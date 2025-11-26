// server/routes/registrationRoutes.js
const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();


const Registration = require("../models/Registration");
const User = require("../models/User");
const Workshop = require("../models/Workshop");
const Trip = require("../models/Trip");
const Bazaar = require("../models/Bazaar");
const Conference = require("../models/Conference");
const GymSession = require("../models/GymSession");
let Vendor;

try {
  Vendor = require("../models/Vendor");
} catch (_) {
  Vendor = null;
}

// ---------- helpers ----------
function getSessionId(req) {
  const h = req.headers || {};
  // headers (your frontend sends these)
  if (h["session-id"]) return h["session-id"];
  if (h["x-session-id"]) return h["x-session-id"];
  const auth = h["authorization"];
  if (auth && typeof auth === "string" && auth.startsWith("Session ")) {
    return auth.slice("Session ".length).trim();
  }
  // fallback (just in case)
  if (req.query?.sessionId) return req.query.sessionId;
  if (req.body?.sessionId) return req.body.sessionId;
  return null;
}

async function resolveUserId(req) {
  if (req.user?._id) {
    console.log('📝 [resolveUserId] Found user from req.user:', req.user._id);
    return req.user._id; // if some auth already set it
  }
  
  const sid = getSessionId(req);
  console.log('📝 [resolveUserId] Session ID from request:', sid);
  
  if (!sid) {
    console.log('📝 [resolveUserId] No session ID found');
    return null;
  }

  const u = await User.findOne({ sessionId: sid }).select("_id email role").lean();
  console.log('📝 [resolveUserId] User lookup result:', u);
  
  if (u?._id) return u._id;

  if (Vendor) {
    const v = await Vendor.findOne({ sessionId: sid }).select("_id").lean();
    console.log('📝 [resolveUserId] Vendor lookup result:', v);
    if (v?._id) return v._id;
  }
  
  console.log('📝 [resolveUserId] No user/vendor found for session');
  return null;
}

function requireFields(obj, fields) {
  const missing = fields.filter((f) => !obj[f]);
  if (missing.length) {
    const e = new Error(`Missing field(s): ${missing.join(", ")}`);
    e.status = 400;
    throw e;
  }
}

function toObjectIdMaybe(id) {
  // Registration.eventId is ObjectId in your model
  if (mongoose.Types.ObjectId.isValid(id)) return new mongoose.Types.ObjectId(id);
  return id; // if your event ids are strings for some kinds, this still works
}

// ---------- routes ----------

// GET /api/secure/registrations/mine
router.get("/mine", async (req, res, next) => {
  try {
    const userId = await resolveUserId(req);
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const regs = await Registration.find({ userId }).sort({ createdAt: -1 }).lean();
    
    // Enrich registrations with event start dates
    const enrichedRegs = await Promise.all(regs.map(async (reg) => {
      try {
        let EventModel;
        switch (reg.kind) {
          case 'workshop':
            EventModel = require('../models/Workshop');
            break;
          case 'trip':
            EventModel = require('../models/Trip');
            break;
          case 'bazaar':
            EventModel = require('../models/Bazaar');
            break;
          case 'conference':
            EventModel = require('../models/Conference');
            break;
          case 'gymSession':
            EventModel = require('../models/GymSession');
            break;
          default:
            return reg;
        }
        
        const event = await EventModel.findById(reg.eventId).select('startDate date location').lean();
        if (event) {
          return {
            ...reg,
            eventStartDate: event.startDate || event.date || null,
            eventLocation: event.location || null
          };
        }
      } catch (err) {
        console.error(`Error fetching event ${reg.kind} ${reg.eventId}:`, err);
      }
      return reg;
    }));
    
    return res.json({ registrations: enrichedRegs });
  } catch (err) {
    next(err);
  }
});

// POST /api/secure/registrations
// body: { kind: "workshop"|"trip", eventId, fullName, email, schoolId, eventName? }
router.post("/", async (req, res, next) => {
  try {
    // Debug logging
    console.log('📝 [REGISTER] Incoming request');
    console.log('📝 [REGISTER] Headers:', JSON.stringify({
      'session-id': req.headers['session-id'],
      'x-session-id': req.headers['x-session-id'],
      'authorization': req.headers['authorization']
    }));
    console.log('📝 [REGISTER] Body:', JSON.stringify(req.body));
    
    const sessionId = getSessionId(req);
    console.log('📝 [REGISTER] Extracted sessionId:', sessionId);
    
    const userId = await resolveUserId(req);
    console.log('📝 [REGISTER] Resolved userId:', userId);
    
    if (!userId) {
      console.log('❌ [REGISTER] No userId found - returning 401');
      return res.status(401).json({ message: "Unauthorized" });
    }

    const { kind, eventId, fullName, email, schoolId, eventName } = req.body || {};
    
    // Validate required fields (schoolId can be empty string)
    const missing = [];
    if (!kind) missing.push("kind");
    if (!eventId) missing.push("eventId");
    if (!fullName) missing.push("fullName");
    if (!email) missing.push("email");
    if (schoolId === undefined || schoolId === null) missing.push("schoolId");
    
    if (missing.length) {
      console.log('❌ [REGISTER] Missing fields:', missing);
      return res.status(400).json({ 
        success: false,
        message: `Missing required field(s): ${missing.join(", ")}` 
      });
    }

    // Normalize event kind (handle variations like "gymSession" -> "gymsession")
    let KIND = String(kind).toLowerCase();
    // Map common variations
    if (KIND === 'gymsession' || KIND === 'gym-session' || KIND === 'gym_session') {
      KIND = 'gymSession';
    }
    
    const validKinds = ["workshop", "trip", "gymSession", "bazaar", "conference"];
    if (!validKinds.includes(KIND)) {
      console.log('❌ [REGISTER] Invalid kind:', KIND);
      return res.status(400).json({ 
        success: false,
        message: `Invalid event type. Must be one of: ${validKinds.join(', ')}` 
      });
    }
    
    console.log('✅ [REGISTER] Validated fields - kind:', KIND, 'eventId:', eventId);

    const eventObjId = toObjectIdMaybe(eventId);

    // Ensure schoolId is always a string (even if empty)
    const schoolIdValue = schoolId || '';
    
    // Fetch event to get price
    let eventPrice = 0;
    try {
      let EventModel;
      switch (KIND) {
        case 'workshop':
          EventModel = require('../models/Workshop');
          break;
        case 'trip':
          EventModel = require('../models/Trip');
          break;
        case 'bazaar':
          EventModel = require('../models/Bazaar');
          break;
        case 'conference':
          EventModel = require('../models/Conference');
          break;
        case 'gymsession':
          EventModel = require('../models/GymSession');
          break;
      }
      
      if (EventModel) {
        const event = await EventModel.findById(eventObjId).select('price fee').lean();
        if (event) {
          eventPrice = event.price || event.fee || 0;
          console.log('💰 [REGISTER] Event price:', eventPrice);
        }
      }
    } catch (err) {
      console.warn('⚠️ [REGISTER] Could not fetch event price:', err.message);
    }
    
    console.log('✅ [REGISTER] Creating registration with schoolId:', schoolIdValue || '(empty string)');
    
    // Create registration - free events are automatically completed
    const reg = await Registration.findOneAndUpdate(
  { userId, kind: KIND, eventId: eventObjId },
  {
    $setOnInsert: {
      userId,
      kind: KIND,
      eventId: eventObjId,
      fullName,
      email,
      schoolId: schoolIdValue, // Always set, even if empty string
      eventName,
      paymentStatus: eventPrice > 0 ? 'pending' : 'completed', // Free events are automatically completed
      amount: eventPrice || 0, // Set the event price
    },
  },
  { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
);

    console.log('✅ [REGISTER] Registration created successfully:', reg._id);
     // Add user to workshop's registeredUsers array
    if (KIND === 'workshop') {
      try {
        const Workshop = require('../models/Workshop');
        const workshop = await Workshop.findById(eventObjId);
        if (workshop) {
          const userIdStr = userId.toString();
          console.log('👥 [REGISTER] Current workshop registeredUsers:', workshop.registeredUsers);
          if (!workshop.registeredUsers.includes(userIdStr)) {
            console.log('➕ [REGISTER] Adding user to workshop registeredUsers');
            workshop.registeredUsers.push(userIdStr);
            await workshop.save();
            console.log('✅ [REGISTER] User added to workshop. New registeredUsers:', workshop.registeredUsers);
          } else {
            console.log('ℹ️ [REGISTER] User already in workshop registeredUsers');
          }
        }
      } catch (workshopErr) {
        console.error('❌ [REGISTER] Error updating workshop registeredUsers:', workshopErr);
        // Don't fail the registration if workshop update fails
      }
    }
    if (KIND === 'gymSession') {
  try {
    const GymSession = require('../models/GymSession');
    const gymSession = await GymSession.findById(eventObjId);
    if (gymSession) {
      const userIdStr = userId.toString();
      console.log('👥 [REGISTER] Current gym session registeredUsers:', gymSession.registeredUsers);
      if (!gymSession.registeredUsers.includes(userIdStr)) {
        console.log('➕ [REGISTER] Adding user to gym session registeredUsers');
        gymSession.registeredUsers.push(userIdStr);
        await gymSession.save();
        console.log('✅ [REGISTER] User added to gym session. New registeredUsers:', gymSession.registeredUsers);
      } else {
        console.log('ℹ️ [REGISTER] User already in gym session registeredUsers');
      }
    }
  } catch (gymErr) {
    console.error('❌ [REGISTER] Error updating gym session registeredUsers:', gymErr);
    // Don't fail the registration if gym session update fails
  }
}
    return res.status(201).json({ ok: true, registration: reg });
  } catch (err) {
    console.error('❌ [REGISTER] Error:', err);
    console.error('❌ [REGISTER] Error stack:', err.stack);
    
    // Ensure we always return JSON, never let Express default handler return HTML
    if (err?.code === 11000) {
      // unique (userId,kind,eventId) -> already registered
      console.log('ℹ️ [REGISTER] Already registered');
      return res.status(200).json({ ok: true, message: "Already registered" });
    }
    
    // Ensure all errors return JSON
    const status = err.status || err.statusCode || 500;
    const message = err.message || 'Registration failed';
    
    console.log(`❌ [REGISTER] Returning error ${status}:`, message);
    
    // Make absolutely sure we return JSON
    res.status(status).json({ 
      success: false,
      message: message,
      ...(process.env.NODE_ENV === 'development' && { 
        stack: err.stack,
        error: err.toString()
      })
    });
    
    // Don't call next() - we've already sent the response
    return;
  }
});

// DELETE /api/secure/registrations/:id  (enforce ownership)
router.delete("/:id", async (req, res, next) => {
  try {
    const userId = await resolveUserId(req);
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const { id } = req.params;
    const del = await Registration.findOneAndDelete({ _id: id, userId });
    if (!del) return res.status(404).json({ message: "Registration not found" });

    return res.status(200).json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// POST /api/secure/registrations/cancel/:registrationId
router.post("/cancel/:registrationId", async (req, res) => {
  try {
    console.log("=== CANCELLATION STARTED ===");
    const { registrationId } = req.params;
    const userId = await resolveUserId(req);
    
    console.log("User ID:", userId);
    console.log("Registration ID:", registrationId);
    
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    // Find the registration and verify ownership
    const registration = await Registration.findById(registrationId);
    console.log("Registration found:", registration);
    
    if (!registration) {
      return res.status(404).json({ message: "Registration not found" });
    }

    // Check if user owns this registration
    if (registration.userId.toString() !== userId.toString()) {
      return res.status(403).json({ message: "Not authorized to cancel this registration" });
    }

    // Check if there are still 2 weeks for the event
    // Get the correct event model based on registration kind
    let EventModel;
    let event;
    
    switch (registration.kind) {
      case 'workshop':
        EventModel = Workshop;
        break;
      case 'trip':
        EventModel = Trip;
        break;
      case 'bazaar':
        EventModel = Bazaar;
        break;
      case 'conference':
        EventModel = Conference;
        break;
      case 'gymSession':
        EventModel = GymSession;
        break;
      default:
        return res.status(400).json({ message: `Unsupported event type: ${registration.kind}` });
    }
    
    event = await EventModel.findById(registration.eventId);
    console.log(`${registration.kind} found:`, event);
    
    if (!event) {
      return res.status(404).json({ message: `${registration.kind.charAt(0).toUpperCase() + registration.kind.slice(1)} not found` });
    }

    // Get start date - different models may have different field names
    const eventStartDate = event.startDate || event.date;
    
    if (!eventStartDate) {
      console.warn(`Event ${registration.kind} ${registration.eventId} has no start date`);
      // Allow cancellation if date is missing (frontend already handles this case)
    } else {
      const twoWeeksBefore = new Date(eventStartDate);
      twoWeeksBefore.setDate(twoWeeksBefore.getDate() - 14);
      
      console.log("Event start date:", eventStartDate);
      console.log("Two weeks before:", twoWeeksBefore);
      console.log("Current date:", new Date());
      
      if (new Date() > twoWeeksBefore) {
        const daysUntil = Math.ceil((new Date(eventStartDate) - new Date()) / (1000 * 60 * 60 * 24));
        return res.status(400).json({ 
          message: `Cancellation can only be accepted if there are still 2 weeks for the event. The event is in ${daysUntil} day(s).` 
        });
      }
    }

    // Refund process: add amount back to user wallet
    const user = await User.findById(userId);
    console.log("User before refund:", JSON.stringify(user, null, 2));
    
    // For testing: if amount is 0, refund a test amount of $50
    const refundAmount = registration.amount > 0 ? registration.amount : 50;
    console.log("Registration amount:", registration.amount);
    console.log("Refund amount:", refundAmount);
    
    if (refundAmount > 0) {
      console.log("Processing refund...");
      
      // Handle both wallet structures: number or object
      if (typeof user.wallet === 'number') {
        console.log("Old wallet structure (number)");
        user.wallet = (user.wallet || 0) + refundAmount;
      } else if (user.wallet && typeof user.wallet === 'object') {
        console.log("New wallet structure (object)");
        user.wallet.balance = (user.wallet.balance || 0) + refundAmount;
        user.wallet.lastUpdated = new Date();
      } else {
        console.log("No wallet structure - creating new");
        user.wallet = {
          balance: refundAmount,
          currency: 'USD',
          lastUpdated: new Date()
        };
      }
      
      console.log("User wallet after refund calculation:", JSON.stringify(user.wallet, null, 2));
      
      // Save the user and verify it worked
      const savedUser = await user.save();
      console.log("User saved successfully:", JSON.stringify(savedUser.wallet, null, 2));
    }

    // Delete the registration
    await Registration.findByIdAndDelete(registrationId);
    
    // Remove user from event's registeredUsers/attendees/participants array
    try {
      const userIdStr = userId.toString();
      
      // Remove from registeredUsers (workshops, gym sessions)
      if (event && event.registeredUsers && Array.isArray(event.registeredUsers)) {
        event.registeredUsers = event.registeredUsers.filter(id => {
          const idStr = id.toString ? id.toString() : String(id);
          return idStr !== userIdStr;
        });
        await event.save();
        console.log(`➖ [CANCEL] Removed user from ${registration.kind} registeredUsers`);
      }
      
      // Remove from attendees (bazaars, conferences)
      if (event && event.attendees && Array.isArray(event.attendees)) {
        event.attendees = event.attendees.filter(id => {
          const idStr = id.toString ? id.toString() : String(id);
          return idStr !== userIdStr;
        });
        await event.save();
        console.log(`➖ [CANCEL] Removed user from ${registration.kind} attendees`);
      }
      
      // Remove from participants (trips)
      if (event && event.participants && Array.isArray(event.participants)) {
        event.participants = event.participants.filter(id => {
          const idStr = id.toString ? id.toString() : String(id);
          return idStr !== userIdStr;
        });
        await event.save();
        console.log(`➖ [CANCEL] Removed user from ${registration.kind} participants`);
      }
    } catch (eventUpdateErr) {
      console.error(`❌ [CANCEL] Error removing user from ${registration.kind}:`, eventUpdateErr);
      // Don't fail the cancellation if event update fails
    }
    
    console.log("Registration deleted");

    // Get wallet balance for response
    let walletBalance = 0;
    if (typeof user.wallet === 'number') {
      walletBalance = user.wallet;
    } else if (user.wallet && typeof user.wallet === 'object') {
      walletBalance = user.wallet.balance || 0;
    }
    
    res.json({
      ok: true,
      message: refundAmount > 0 
        ? "Registration cancelled and amount refunded to wallet" 
        : "Registration cancelled successfully",
      walletBalance: walletBalance,
      refundedAmount: refundAmount
    });
    
    console.log("=== CANCELLATION COMPLETED ===");
  } catch (err) {
    console.error("Cancel registration error:", err);
    res.status(500).json({ message: "Server error during cancellation" });
  }
});

// GET /api/secure/registrations/wallet
router.get("/wallet", async (req, res) => {
  try {
    const userId = await resolveUserId(req);
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const user = await User.findById(userId).select("wallet");
    if (!user) return res.status(404).json({ message: "User not found" });

    // Handle both wallet structures: number or object
    let balance, currency;
    
    if (typeof user.wallet === 'number') {
      balance = user.wallet;
      currency = 'USD';
    } else if (user.wallet && typeof user.wallet === 'object') {
      balance = user.wallet.balance || 0;
      currency = user.wallet.currency || 'USD';
    } else {
      balance = 0;
      currency = 'USD';
    }

    res.json({
      message: "Wallet fetched successfully",
      balance: balance,
      currency: currency
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

// POST /api/secure/registrations/send-certificate/:registrationId
router.post("/send-certificate/:registrationId", async (req, res) => {
  try {
    // === ADD THESE 5 LINES ===
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
      return res.status(500).json({ 
        message: "Email service not configured. Please check environment variables." 
      });
    }
    // ==========================
    const { registrationId } = req.params;
    const registration = await Registration.findById(registrationId);
    if (!registration) return res.status(404).json({ message: "Registration not found" });

    // Only workshops get certificates
    if (registration.kind !== "workshop")
      return res.status(400).json({ message: "Certificates only for workshops" });

    const nodemailer = require("nodemailer");

    // Configure email transporter (make sure .env has EMAIL_USER and EMAIL_PASS)
    const transporter = nodemailer.createTransport({
      service: process.env.EMAIL_SERVICE,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });

    const mailOptions = {
      from: process.env.EMAIL_FROM,
      to: registration.email,
      subject: `Certificate of Attendance: ${registration.eventName}`,
      text: `Hi ${registration.fullName},\n\nCongratulations! You have completed the workshop "${registration.eventName}". Attached is your certificate.\n\nBest regards,\nWorkshop Team`,
      // attachments: [
      //   { filename: "certificate.pdf", path: "/path/to/certificate.pdf" }
      // ],
    };

    await transporter.sendMail(mailOptions);

    res.json({ message: "Certificate sent successfully" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});


module.exports = router;
