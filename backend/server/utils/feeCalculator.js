/**
 * Calculate participation fee for vendor applications
 * 
 * For bazaar: based on location and booth size
 * For booth: based on duration and location
 */

// Fee structure configuration
const FEE_STRUCTURE = {
  bazaar: {
    // Base fees by location (per day)
    location: {
      'GUC Cairo': { base: 50, '2x2': 100, '4x4': 200 },
      'GUC Berlin': { base: 75, '2x2': 150, '4x4': 300 },
      'default': { base: 50, '2x2': 100, '4x4': 200 }
    }
  },
  booth: {
    // Base fees by location (per day)
    location: {
      'GUC Cairo': { base: 30 },
      'GUC Berlin': { base: 45 },
      'default': { base: 30 }
    }
  }
};

/**
 * Calculate participation fee for a bazaar application
 * @param {String} location - Bazaar location
 * @param {String} boothSize - Booth size ('2x2' or '4x4')
 * @param {Date} startDate - Bazaar start date
 * @param {Date} endDate - Bazaar end date
 * @returns {Number} Calculated fee
 */
const calculateBazaarFee = (location, boothSize, startDate, endDate) => {
  const locationConfig = FEE_STRUCTURE.bazaar.location[location] || FEE_STRUCTURE.bazaar.location['default'];
  
  // Calculate duration in days
  const start = new Date(startDate);
  const end = new Date(endDate);
  const durationDays = Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1; // Include both start and end day
  
  // Get booth size fee
  const boothFee = locationConfig[boothSize] || locationConfig.base;
  
  // Calculate total: base fee + (booth size fee * duration)
  const totalFee = locationConfig.base + (boothFee * durationDays);
  
  return Math.round(totalFee * 100) / 100; // Round to 2 decimal places
};

/**
 * Calculate participation fee for a booth application
 * @param {String} location - Booth location
 * @param {Date} startDate - Booth start date
 * @param {Date} endDate - Booth end date
 * @returns {Number} Calculated fee
 */
const calculateBoothFee = (location, startDate, endDate) => {
  const locationConfig = FEE_STRUCTURE.booth.location[location] || FEE_STRUCTURE.booth.location['default'];
  
  // Calculate duration in days
  const start = new Date(startDate);
  const end = new Date(endDate);
  const durationDays = Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1; // Include both start and end day
  
  // Calculate total: base fee * duration
  const totalFee = locationConfig.base * durationDays;
  
  return Math.round(totalFee * 100) / 100; // Round to 2 decimal places
};

module.exports = {
  calculateBazaarFee,
  calculateBoothFee
};

