const express = require('express');
const Bazaar = require('../models/Bazaar');
const Trip = require('../models/Trip');
const Workshop = require('../models/Workshop');
const Conference = require('../models/Conference');

const router = express.Router();

const normalize = (doc, kind) => ({
  id: String(doc._id),
  kind,
  name: doc.name,
  description: doc.description,
  location: doc.location,
  startDate: doc.startDate,
  endDate: doc.endDate,
  status: doc.status,
  capacity: doc.capacity ?? null,
  price: doc.price ?? null,
  agenda: doc.agenda ?? null,
  professors: Array.isArray(doc.professors) ? doc.professors : [],
  registrationDeadline: doc.registrationDeadline ?? null,
  vendors: Array.isArray(doc.vendors) ? doc.vendors : undefined,
});

// sanity
router.get('/test', (_req, res) => res.json({ ok: true, where: 'public events' }));

// GET /api/events/upcoming (PUBLIC)
router.get('/upcoming', async (req, res, next) => {
  try {
    const { type, from, to, page = 1, limit = 50 } = req.query;
    const now = new Date();
    const startLower = from ? new Date(from) : now;
    const endUpper = to ? new Date(to) : null;
    const want = (t) => !type || type === t;

    const baseDate = () => {
      const f = { endDate: { $gte: now }, startDate: { $gte: startLower } };
      if (endUpper) f.startDate.$lte = endUpper;
      return f;
    };

    const queries = [];
    if (want('bazaar')) {
      let q = Bazaar.find(baseDate());
      if (Bazaar.schema.path('vendors')) {
        q = q.populate({ path: 'vendors', select: 'companyName email approved name' });
      }
      queries.push(q.lean());
    }
    if (want('trip'))        queries.push(Trip.find(baseDate()).lean());
    if (want('conference'))  queries.push(Conference.find({ ...baseDate(), status: 'published' }).lean());
    if (want('workshop'))    queries.push(Workshop.find({ ...baseDate(), status: 'approved', isPublished: true }).lean());

    const chunks = await Promise.all(queries);
    const all = chunks.flat().map(d => {
      const kind = d?.price != null ? 'trip'
                  : Array.isArray(d?.professors) ? 'workshop'
                  : d?.requiredBudget != null ? 'conference'
                  : 'bazaar';
      return normalize(d, kind);
    }).sort((a,b)=> new Date(a.startDate) - new Date(b.startDate));

    const p = Math.max(1, parseInt(page));
    const l = Math.min(100, Math.max(1, parseInt(limit)));
    const start = (p - 1) * l;

    res.json({ count: all.length, page: p, limit: l, results: all.slice(start, start + l) });
  } catch (e) { next(e); }
});

// GET /api/events/search (PUBLIC)
router.get('/search', async (req, res, next) => {
  try {
    const { q, type, prof, page = 1, limit = 50 } = req.query;
    const nameFilter = q ? { name: { $regex: q, $options: 'i' } } : {};
    const want = (t) => !type || type === t;

    const queries = [];
    if (want('bazaar')) {
      let qy = Bazaar.find(nameFilter);
      if (Bazaar.schema.path('vendors')) {
        qy = qy.populate({ path: 'vendors', select: 'companyName email approved name' });
      }
      queries.push(qy.lean());
    }
    if (want('trip'))        queries.push(Trip.find(nameFilter).lean());
    if (want('conference'))  queries.push(Conference.find({ ...nameFilter, status: 'published' }).lean());
    if (want('workshop')) {
      const profFilter = prof ? { professors: { $elemMatch: { $regex: prof, $options: 'i' } } } : {};
      queries.push(Workshop.find({ ...nameFilter, ...profFilter, status: 'approved', isPublished: true }).lean());
    }

    const chunks = await Promise.all(queries);
    const all = chunks.flat().map(d => {
      const kind = d?.price != null ? 'trip'
                  : Array.isArray(d?.professors) ? 'workshop'
                  : d?.requiredBudget != null ? 'conference'
                  : 'bazaar';
      return normalize(d, kind);
    }).sort((a,b)=> new Date(a.startDate) - new Date(b.startDate));

    const p = Math.max(1, parseInt(page));
    const l = Math.min(100, Math.max(1, parseInt(limit)));
    const start = (p - 1) * l;

    res.json({ count: all.length, page: p, limit: l, results: all.slice(start, start + l) });
  } catch (e) { next(e); }
});

module.exports = router;
