const jwt = require('jsonwebtoken');
const Incident = require('../models/Incident');
const User = require('../models/User');

const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || '7d',
  });
};

// @desc    Register a new user
// @route   POST /api/auth/register
// @access  Public
const register = async (req, res, next) => {
  try {
    const { name, email, password, role = 'user' } = req.body;

    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({ message: 'Email already registered' });
    }

    const newUser = await User.create({ name, email, password, role });

    // Generate token and return user (never password)
    res.status(201).json({
      message: 'User registered successfully',
      token: generateToken(newUser._id),
      user: {
        id: newUser._id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Authenticate user and return token
// @route   POST /api/auth/login
// @access  Public
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    res.status(200).json({
      message: 'Logged in successfully',
      token: generateToken(user._id),
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get current user (protected route)
// @route   GET /api/auth/me
// @access  Private
const me = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.status(200).json({
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    next(error);
  }
};

const getMembers = async (req, res, next) => {
  try {
    const [engineers, workloads] = await Promise.all([
      User.find({ role: 'user' }, 'name email').lean(),
      Incident.aggregate([
        {
          $match: {
            assignedTo: { $type: 'objectId' },
            status: { $in: ['Open', 'In Progress'] },
          },
        },
        {
          $group: {
            _id: '$assignedTo',
            activeIncidentCount: { $sum: 1 },
          },
        },
      ]),
    ]);

    const activeCounts = new Map(
      workloads.map(({ _id, activeIncidentCount }) => [
        _id.toString(),
        activeIncidentCount,
      ])
    );
    const members = engineers
      .map((engineer) => ({
        ...engineer,
        activeIncidentCount: activeCounts.get(engineer._id.toString()) || 0,
      }))
      .sort((a, b) =>
        a.activeIncidentCount - b.activeIncidentCount ||
        a.name.localeCompare(b.name) ||
        a.email.localeCompare(b.email)
      );

    res.status(200).json(members);
  } catch (error) {
    next(error);
  }
};

module.exports = { register, login, me, getMembers };
