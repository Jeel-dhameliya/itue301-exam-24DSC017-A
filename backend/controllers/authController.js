const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { getJwtSecret } = require('../middleware/authGuard');

async function register(req, res, next) {
  try {
    const { name, email, password, phone } = req.body || {};

    if (!password || String(password).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password is required (minimum 6 characters)',
      });
    }

    const passwordHash = await bcrypt.hash(String(password), 10);

    // Always enforce patient role on public registration (ignore client-supplied role)
    const createdUser = await User.create({
      name,
      email,
      password: passwordHash,
      phone,
      role: 'patient',
    });

    return res.status(201).json({
      success: true,
      message: 'Patient registered successfully',
      data: {
        user: {
          id: createdUser._id.toString(),
          name: createdUser.name,
          email: createdUser.email,
          phone: createdUser.phone,
          role: createdUser.role,
        },
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required',
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select(
      '+password'
    );

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    const isMatch = await bcrypt.compare(String(password), user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    const secret = getJwtSecret();
    if (!secret) {
      return res.status(500).json({
        success: false,
        message: 'Server configuration error',
      });
    }

    const token = jwt.sign(
      { id: user._id.toString(), role: user.role },
      secret,
      { expiresIn: '1h' }
    );

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      data: {
        token,
        user: {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.role,
        },
      },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { register, login };
