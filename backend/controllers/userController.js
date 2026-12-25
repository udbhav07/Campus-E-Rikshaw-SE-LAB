const User = require('../models/User');
const { httpError } = require('../utils/httpError');

/**
 * Returns the logged-in user's own profile.
 */
const getMyProfile = (req, res) => {
  res.json(req.user);
};

/**
 * Updates the logged-in user's name and campusId. Other fields, such as role, are ignored.
 */
const updateMyProfile = async (req, res, next) => {
  try {
    const { name, campusId } = req.body;
    if (typeof name !== 'string' || !name.trim()) throw httpError(400, 'Name is required');

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { name: name.trim(), campusId },
      { new: true } // return the updated user
    );
    res.json(user);
  } catch (err) {
    next(err);
  }
};

module.exports = { getMyProfile, updateMyProfile };
