const User = require('../models/User');
const Bazaar = require('../models/Bazaar');
const Trip = require('../models/Trip');
const Workshop = require('../models/Workshop');
const Conference = require('../models/Conference');
const GymSession = require('../models/GymSession');

// Add event to favorites
const addToFavorites = async (req, res) => {
  try {
    const { eventType, eventId } = req.params;
    const userId = req.user._id;

    console.log(`⭐ Adding to favorites: ${eventType}/${eventId} for user ${userId}`);

    // Validate event type
    const validTypes = ['bazaar', 'trip', 'workshop', 'conference', 'gymSession'];
    if (!validTypes.includes(eventType)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid event type'
      });
    }

    // Check if event exists
    let Model;
    switch (eventType) {
      case 'bazaar': Model = Bazaar; break;
      case 'trip': Model = Trip; break;
      case 'workshop': Model = Workshop; break;
      case 'conference': Model = Conference; break;
      case 'gymSession': Model = GymSession; break;
    }

    const event = await Model.findById(eventId);
    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found'
      });
    }

    // Get user
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Check if already in favorites
    const alreadyFavorited = user.favorites.some(
      fav => fav.eventId === eventId && fav.eventType === eventType
    );

    if (alreadyFavorited) {
      return res.status(400).json({
        success: false,
        message: 'Event already in favorites'
      });
    }

    // Add to favorites
    user.favorites.push({
      eventId,
      eventType,
      addedAt: new Date()
    });

    await user.save();

    console.log(`✅ Added to favorites: ${event.name}`);

    res.json({
      success: true,
      message: 'Event added to favorites',
      favorites: user.favorites
    });

  } catch (error) {
    console.error('❌ Error adding to favorites:', error);
    res.status(500).json({
      success: false,
      message: 'Server error adding to favorites',
      error: error.message
    });
  }
};

// Remove event from favorites
const removeFromFavorites = async (req, res) => {
  try {
    const { eventType, eventId } = req.params;
    const userId = req.user._id;

    console.log(`💔 Removing from favorites: ${eventType}/${eventId} for user ${userId}`);

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Remove from favorites
    user.favorites = user.favorites.filter(
      fav => !(fav.eventId === eventId && fav.eventType === eventType)
    );

    await user.save();

    console.log(`✅ Removed from favorites`);

    res.json({
      success: true,
      message: 'Event removed from favorites',
      favorites: user.favorites
    });

  } catch (error) {
    console.error('❌ Error removing from favorites:', error);
    res.status(500).json({
      success: false,
      message: 'Server error removing from favorites',
      error: error.message
    });
  }
};

// Get user's favorites list
const getFavorites = async (req, res) => {
  try {
    const userId = req.user._id;

    console.log(`📋 Getting favorites for user ${userId}`);

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Fetch full event details for each favorite
    const favoritesWithDetails = await Promise.all(
      user.favorites.map(async (fav) => {
        try {
          let Model;
          switch (fav.eventType) {
            case 'bazaar': Model = Bazaar; break;
            case 'trip': Model = Trip; break;
            case 'workshop': Model = Workshop; break;
            case 'conference': Model = Conference; break;
            case 'gymSession': Model = GymSession; break;
            default: return null;
          }

          const event = await Model.findById(fav.eventId);
          if (!event || event.deleted) return null;

          return {
            _id: event._id,
            id: event._id,
            kind: fav.eventType,
            name: event.name,
            description: event.description,
            location: event.location,
            startDate: event.startDate || event.date,
            endDate: event.endDate || event.date,
            status: event.status,
            capacity: event.capacity || event.maxParticipants,
            price: event.price,
            registrationDeadline: event.registrationDeadline,
            averageRating: event.averageRating || 0,
            totalRatings: event.totalRatings || 0,
            totalComments: event.totalComments || 0,
            addedToFavoritesAt: fav.addedAt,
            professors: event.professors,
            faculty: event.faculty
          };
        } catch (err) {
          console.error(`Error fetching event ${fav.eventId}:`, err);
          return null;
        }
      })
    );

    // Filter out null values (deleted or not found events)
    const validFavorites = favoritesWithDetails.filter(fav => fav !== null);

    console.log(`✅ Found ${validFavorites.length} favorites`);

    res.json({
      success: true,
      count: validFavorites.length,
      favorites: validFavorites
    });

  } catch (error) {
    console.error('❌ Error getting favorites:', error);
    res.status(500).json({
      success: false,
      message: 'Server error getting favorites',
      error: error.message
    });
  }
};

// Check if event is in favorites
const checkFavorite = async (req, res) => {
  try {
    const { eventType, eventId } = req.params;
    const userId = req.user._id;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    const isFavorite = user.favorites.some(
      fav => fav.eventId === eventId && fav.eventType === eventType
    );

    res.json({
      success: true,
      isFavorite
    });

  } catch (error) {
    console.error('❌ Error checking favorite:', error);
    res.status(500).json({
      success: false,
      message: 'Server error checking favorite',
      error: error.message
    });
  }
};

module.exports = {
  addToFavorites,
  removeFromFavorites,
  getFavorites,
  checkFavorite
};
