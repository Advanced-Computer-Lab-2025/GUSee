/**
 * Calculate participation fees for vendor applications
 * 
 * For Bazaar: Based on location and booth size
 * For Booth: Based on duration (weeks) and location
 */

// Fee structure - can be configured
const FEE_STRUCTURE = {
  bazaar: {
    // Base fees by location (can be customized)
    locationMultipliers: {
      'Main Hall': 1.2,
      'Outdoor Area': 0.8,
      'Exhibition Center': 1.5,
      'default': 1.0
    },
    // Base fees by booth size
    boothSize: {
      '2x2': 100,  // Base fee for 2x2
      '4x4': 200   // Base fee for 4x4
    }
  },
  booth: {
    // Base fee per week
    baseFeePerWeek: 50,
    // Location multipliers
    locationMultipliers: {
      'Main Entrance': 1.3,
      'Food Court': 1.1,
      'Student Center': 1.0,
      'Library Area': 0.9,
      'default': 1.0
    },
    // Minimum fee
    minimumFee: 50
  }
};

/**
 * Calculate fee for bazaar application
 * @param {string} location - Bazaar location
 * @param {string} boothSize - Booth size ('2x2' or '4x4')
 * @returns {number} Calculated fee
 */
function calculateBazaarFee(location, boothSize) {
  const baseFee = FEE_STRUCTURE.bazaar.boothSize[boothSize] || FEE_STRUCTURE.bazaar.boothSize['2x2'];
  const locationMultiplier = FEE_STRUCTURE.bazaar.locationMultipliers[location] || 
                            FEE_STRUCTURE.bazaar.locationMultipliers['default'];
  
  return Math.round(baseFee * locationMultiplier);
}

/**
 * Calculate fee for booth application
 * @param {number} durationWeeks - Duration in weeks (1-4)
 * @param {string} boothLocation - Booth location
 * @returns {number} Calculated fee
 */
function calculateBoothFee(durationWeeks, boothLocation) {
  const baseFeePerWeek = FEE_STRUCTURE.booth.baseFeePerWeek;
  const locationMultiplier = FEE_STRUCTURE.booth.locationMultipliers[boothLocation] || 
                            FEE_STRUCTURE.booth.locationMultipliers['default'];
  
  const totalFee = baseFeePerWeek * durationWeeks * locationMultiplier;
  return Math.max(Math.round(totalFee), FEE_STRUCTURE.booth.minimumFee);
}

module.exports = {
  calculateBazaarFee,
  calculateBoothFee,
  FEE_STRUCTURE
};

