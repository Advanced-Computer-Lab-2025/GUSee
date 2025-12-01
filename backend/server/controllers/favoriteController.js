const User = require('../models/User');

// Add event to favorites
const addToFavorites = async (req, res) => {
  try {
    const userId = req.user._id;
    const { eventId, eventType } = req.body;

    // Validate required fields
    if (!eventId || !eventType) {
      return res.status(400).json({
        success: false,
        message: 'Event ID and event type are required'
      });
    }

    // Validate event type
    const validEventTypes = ['bazaar', 'trip', 'workshop', 'conference', 'gymSession'];
    if (!validEventTypes.includes(eventType)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid event type'
      });
    }

    // Find user
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Check if already in favorites
    const existingFavorite = user.favorites.find(
      fav => fav.eventId === eventId && fav.eventType === eventType
    );

    if (existingFavorite) {
      return res.status(400).json({
        success: false,
        message: 'Event is already in favorites'
      });
    }

    // Add to favorites
    user.favorites.push({
      eventId: eventId,
      eventType: eventType,
      addedAt: new Date()
    });

    await user.save();

    console.log(`✅ Event added to favorites: User ${userId}, Event ${eventId} (${eventType})`);

    res.status(200).json({
      success: true,
      message: 'Event added to favorites successfully',
      favorites: user.favorites
    });

  } catch (err) {
    console.error('Error adding to favorites:', err);
    res.status(500).json({
      success: false,
      message: 'Server error adding to favorites'
    });
  }
};

// Remove event from favorites
const removeFromFavorites = async (req, res) => {
  try {
    const userId = req.user._id;
    const { eventId, eventType } = req.body;

    // Validate required fields
    if (!eventId || !eventType) {
      return res.status(400).json({
        success: false,
        message: 'Event ID and event type are required'
      });
    }

    // Find user
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Find and remove from favorites
    const favoriteIndex = user.favorites.findIndex(
      fav => fav.eventId === eventId && fav.eventType === eventType
    );

    if (favoriteIndex === -1) {
      return res.status(404).json({
        success: false,
        message: 'Event not found in favorites'
      });
    }

    user.favorites.splice(favoriteIndex, 1);
    await user.save();

    console.log(`✅ Event removed from favorites: User ${userId}, Event ${eventId} (${eventType})`);

    res.status(200).json({
      success: true,
      message: 'Event removed from favorites successfully',
      favorites: user.favorites
    });

  } catch (err) {
    console.error('Error removing from favorites:', err);
    res.status(500).json({
      success: false,
      message: 'Server error removing from favorites'
    });
  }
};

// Get user's favorites
const getFavorites = async (req, res) => {
  try {
    const userId = req.user._id;

    // Find user
    const user = await User.findById(userId).select('favorites');
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.status(200).json({
      success: true,
      favorites: user.favorites || []
    });

  } catch (err) {
    console.error('Error fetching favorites:', err);
    res.status(500).json({
      success: false,
      message: 'Server error fetching favorites'
    });
  }
};

// Check if event is in favorites
const checkFavorite = async (req, res) => {
  try {
    const userId = req.user._id;
    const { eventId, eventType } = req.params;

    // Find user
    const user = await User.findById(userId).select('favorites');
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Check if in favorites
    const isFavorite = user.favorites.some(
      fav => fav.eventId === eventId && fav.eventType === eventType
    );

    res.status(200).json({
      success: true,
      isFavorite: isFavorite
    });

  } catch (err) {
    console.error('Error checking favorite:', err);
    res.status(500).json({
      success: false,
      message: 'Server error checking favorite'
    });
  }
};

module.exports = {
  addToFavorites,
  removeFromFavorites,
  getFavorites,
  checkFavorite
};

