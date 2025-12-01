const Payment = require('../models/Payment');
const Bazaar = require('../models/Bazaar');
const Trip = require('../models/Trip');
const Workshop = require('../models/Workshop');
const GymSession = require('../models/GymSession');
const mongoose = require('mongoose');

/**
 * Get sales report with revenue from different events
 * Supports filtering by event type and date, and sorting by revenue
 */
const getSalesReport = async (req, res) => {
  try {
    const { eventType, startDate, endDate, sortBy } = req.query;

    // Build query for payments
    const paymentQuery = {
      status: 'completed' // Only count completed payments
    };

    // Filter by event type if provided
    if (eventType && eventType !== 'all') {
      paymentQuery.eventType = eventType;
    }

    // Filter by date if provided
    if (startDate || endDate) {
      paymentQuery.paidAt = {};
      if (startDate) {
        paymentQuery.paidAt.$gte = new Date(startDate);
      }
      if (endDate) {
        // Include the entire end date
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        paymentQuery.paidAt.$lte = end;
      }
    }

    // Get all matching payments
    const payments = await Payment.find(paymentQuery)
      .populate('eventId')
      .lean();

    // Get all events to match by date
    const eventQueries = [];
    
    if (!eventType || eventType === 'all' || eventType === 'bazaar') {
      const bazaarQuery = {};
      if (startDate || endDate) {
        bazaarQuery.startDate = {};
        if (startDate) bazaarQuery.startDate.$gte = new Date(startDate);
        if (endDate) {
          const end = new Date(endDate);
          end.setHours(23, 59, 59, 999);
          bazaarQuery.startDate.$lte = end;
        }
      }
      eventQueries.push({ type: 'bazaar', query: bazaarQuery });
    }

    if (!eventType || eventType === 'all' || eventType === 'trip') {
      const tripQuery = {};
      if (startDate || endDate) {
        tripQuery.startDate = {};
        if (startDate) tripQuery.startDate.$gte = new Date(startDate);
        if (endDate) {
          const end = new Date(endDate);
          end.setHours(23, 59, 59, 999);
          tripQuery.startDate.$lte = end;
        }
      }
      eventQueries.push({ type: 'trip', query: tripQuery });
    }

    if (!eventType || eventType === 'all' || eventType === 'workshop') {
      const workshopQuery = {};
      if (startDate || endDate) {
        workshopQuery.startDate = {};
        if (startDate) workshopQuery.startDate.$gte = new Date(startDate);
        if (endDate) {
          const end = new Date(endDate);
          end.setHours(23, 59, 59, 999);
          workshopQuery.startDate.$lte = end;
        }
      }
      eventQueries.push({ type: 'workshop', query: workshopQuery });
    }

    if (!eventType || eventType === 'all' || eventType === 'gymSession') {
      const gymQuery = {};
      if (startDate || endDate) {
        gymQuery.date = {};
        if (startDate) gymQuery.date.$gte = new Date(startDate);
        if (endDate) {
          const end = new Date(endDate);
          end.setHours(23, 59, 59, 999);
          gymQuery.date.$lte = end;
        }
      }
      eventQueries.push({ type: 'gymSession', query: gymQuery });
    }

    // Fetch events based on queries
    const eventsMap = new Map();
    
    for (const { type, query } of eventQueries) {
      let events = [];
      
      switch (type) {
        case 'bazaar':
          events = await Bazaar.find(query).select('_id name startDate endDate').lean();
          break;
        case 'trip':
          events = await Trip.find(query).select('_id name startDate endDate').lean();
          break;
        case 'workshop':
          events = await Workshop.find(query).select('_id name startDate endDate').lean();
          break;
        case 'gymSession':
          events = await GymSession.find(query).select('_id type date time').lean();
          break;
      }
      
      events.forEach(event => {
        eventsMap.set(event._id.toString(), {
          id: event._id.toString(),
          type: type,
          name: type === 'gymSession' 
            ? `${event.type.charAt(0).toUpperCase() + event.type.slice(1)} Session`
            : event.name,
          startDate: event.startDate || event.date,
          endDate: event.endDate
        });
      });
    }

    // Filter payments to only include events that match the filters
    // Also exclude wallet top-ups (they don't have eventType/eventId)
    const filteredPayments = payments.filter(payment => {
      // Exclude wallet top-ups (they have metadata.type === 'wallet_topup' or no eventType/eventId)
      if (!payment.eventType || !payment.eventId) return false;
      
      // Check if it's a wallet top-up by checking metadata
      if (payment.metadata) {
        const metadataType = payment.metadata.get ? payment.metadata.get('type') : payment.metadata.type;
        if (metadataType === 'wallet_topup') return false;
      }
      
      const eventIdStr = payment.eventId.toString ? payment.eventId.toString() : payment.eventId._id ? payment.eventId._id.toString() : null;
      if (!eventIdStr) return false;
      return eventsMap.has(eventIdStr);
    });

    // Group payments by event
    const eventRevenue = new Map();

    filteredPayments.forEach(payment => {
      const eventIdStr = payment.eventId.toString ? payment.eventId.toString() : payment.eventId._id ? payment.eventId._id.toString() : null;
      if (!eventIdStr) return;
      
      const event = eventsMap.get(eventIdStr);
      if (!event) return;

      if (!eventRevenue.has(eventIdStr)) {
        eventRevenue.set(eventIdStr, {
          eventId: eventIdStr,
          eventName: event.name,
          eventType: event.type,
          startDate: event.startDate,
          endDate: event.endDate,
          totalRevenue: 0,
          paymentCount: 0,
          stripeRevenue: 0,
          walletRevenue: 0
        });
      }

      const revenue = eventRevenue.get(eventIdStr);
      revenue.totalRevenue += payment.amount;
      revenue.paymentCount++;
      
      if (payment.paymentMethod === 'stripe') {
        revenue.stripeRevenue += payment.amount;
      } else if (payment.paymentMethod === 'wallet') {
        revenue.walletRevenue += payment.amount;
      }
    });

    // Convert to array
    let reportData = Array.from(eventRevenue.values());

    // Sort by revenue
    console.log('📊 [SALES REPORT] Sorting by:', sortBy);
    console.log('📊 [SALES REPORT] Sample revenue values before sort:', reportData.slice(0, 3).map(e => ({ name: e.eventName, revenue: e.totalRevenue })));
    
    if (sortBy === 'revenue_asc') {
      reportData.sort((a, b) => {
        const revenueA = Number(a.totalRevenue) || 0;
        const revenueB = Number(b.totalRevenue) || 0;
        return revenueA - revenueB;
      });
    } else if (sortBy === 'revenue_desc' || !sortBy) {
      // Default to descending (highest to lowest)
      reportData.sort((a, b) => {
        const revenueA = Number(a.totalRevenue) || 0;
        const revenueB = Number(b.totalRevenue) || 0;
        return revenueB - revenueA; // b - a for descending
      });
    }
    
    console.log('📊 [SALES REPORT] Sample revenue values after sort:', reportData.slice(0, 3).map(e => ({ name: e.eventName, revenue: e.totalRevenue })));

    // Calculate totals
    const totals = {
      totalEvents: reportData.length,
      totalRevenue: reportData.reduce((sum, event) => sum + event.totalRevenue, 0),
      totalPayments: reportData.reduce((sum, event) => sum + event.paymentCount, 0),
      totalStripeRevenue: reportData.reduce((sum, event) => sum + event.stripeRevenue, 0),
      totalWalletRevenue: reportData.reduce((sum, event) => sum + event.walletRevenue, 0)
    };

    // Group by event type for summary
    const typeSummary = {};
    reportData.forEach(event => {
      if (!typeSummary[event.eventType]) {
        typeSummary[event.eventType] = {
          type: event.eventType,
          count: 0,
          revenue: 0
        };
      }
      typeSummary[event.eventType].count++;
      typeSummary[event.eventType].revenue += event.totalRevenue;
    });

    res.status(200).json({
      success: true,
      filters: {
        eventType: eventType || 'all',
        startDate: startDate || null,
        endDate: endDate || null,
        sortBy: sortBy || 'revenue_desc'
      },
      totals: totals,
      typeSummary: Object.values(typeSummary),
      events: reportData
    });

  } catch (err) {
    console.error('Error generating sales report:', err);
    res.status(500).json({
      success: false,
      message: 'Server error generating sales report'
    });
  }
};

module.exports = {
  getSalesReport
};
