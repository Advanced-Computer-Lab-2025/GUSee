// utils/roleUtils.js
function normalizeRole(role) {
    if (!role) return null;
    return role.toLowerCase().replace(/\s+/g, '_'); 
    // "Student"        -> "student"
    // "Staff"          -> "staff"
    // "Events Office"  -> "events_office"
    // "TA"             -> "ta"
    // "Professor"      -> "professor"
  }
  
  module.exports = { normalizeRole };
  