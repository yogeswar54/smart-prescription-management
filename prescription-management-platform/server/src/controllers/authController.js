const { User } = require('../models/User');
const { PharmacyProfile } = require('../models/PharmacyProfile');
const { DoctorProfile } = require('../models/DoctorProfile');
const { DoctorAvailability } = require('../models/DoctorAvailability');
const { validateFileSecurity, generateStorageKey } = require('../utils/fileSecurity');
const { uploadFile: uploadPrivateFile } = require('../services/storageService');
const {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  refreshTokenExpiryMs,
} = require('../utils/jwt');
const {
  patientRegisterSchema,
  pharmacyRegisterSchema,
  doctorRegisterSchema,
  loginSchema,
  changePasswordSchema,
  formatZodErrors,
} = require('../utils/validation');

// ----- Cookie helper -----

/**
 * Sets the refresh token as an HTTP-only cookie.
 * HTTP-only means JavaScript cannot read it → protects against XSS.
 * secure:true in production means it only travels over HTTPS.
 * sameSite:'strict' in production defends against CSRF.
 */
function setRefreshCookie(res, token) {
  const isProduction = process.env.NODE_ENV === 'production';
  res.cookie('refreshToken', token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'strict' : 'lax',
    maxAge: refreshTokenExpiryMs(),
    path: '/api/v1/auth', // Cookie only sent to auth routes
  });
}

function clearRefreshCookie(res) {
  res.clearCookie('refreshToken', { path: '/api/v1/auth' });
}

// ----- Controllers -----

/**
 * POST /api/v1/auth/register/patient
 * Anyone can register as a patient.
 * The backend always assigns PATIENT role — the frontend cannot choose ADMIN/PHARMACY.
 */
async function registerPatient(req, res, next) {
  try {
    const result = patientRegisterSchema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: formatZodErrors(result.error),
      });
    }

    const { name, email, phone, password, preferredLanguage } = result.data;

    const existing = await User.findOne({ email });
    if (existing) {
      // Use a generic message — do not confirm whether the email exists
      return res.status(409).json({
        success: false,
        message: 'Registration failed. Please check your details or try logging in.',
        errors: [],
      });
    }

    const user = new User({
      name,
      email,
      phone: phone || null,
      passwordHash: password, // pre-save hook will hash this
      role: 'PATIENT',         // hardcoded — not taken from request body
      preferredLanguage,
      accountStatus: 'ACTIVE',
    });

    await user.save();

    return res.status(201).json({
      success: true,
      message: 'Registration successful. You can now log in.',
      data: { user: user.toSafeObject() },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/auth/register/pharmacy
 * Pharmacies register with PENDING_APPROVAL status.
 * They cannot access protected pharmacy routes until an admin approves them.
 */
async function registerPharmacy(req, res, next) {
  try {
    const result = pharmacyRegisterSchema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: formatZodErrors(result.error),
      });
    }

    const { name, email, phone, password, pharmacyName, address } = result.data;

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'Registration failed. Please check your details or try logging in.',
        errors: [],
      });
    }

    const user = new User({
      name,
      email,
      phone: phone || null,
      passwordHash: password,
      role: 'PHARMACY',
      accountStatus: 'PENDING_APPROVAL', // must be approved by admin first
    });

    await user.save();

    // Create the linked pharmacy profile
    await PharmacyProfile.create({
      user: user._id,
      pharmacyName,
      contactPersonName: name,
      address,
    });

    return res.status(201).json({
      success: true,
      message:
        'Pharmacy registration submitted. Your account is pending admin approval. You will be notified once approved.',
      data: { user: user.toSafeObject() },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/auth/register/doctor
 * Doctors register with PENDING_APPROVAL status and optional verification documents.
 * They cannot access patient records or consultations until approved by an admin.
 */
async function registerDoctor(req, res, next) {
  try {
    // Parse supportedConsultationModes if sent as JSON string in multipart/form-data
    const rawBody = { ...req.body };
    if (typeof rawBody.supportedConsultationModes === 'string') {
      try {
        rawBody.supportedConsultationModes = JSON.parse(rawBody.supportedConsultationModes);
      } catch {
        rawBody.supportedConsultationModes = rawBody.supportedConsultationModes
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
      }
    }

    const result = doctorRegisterSchema.safeParse(rawBody);
    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: formatZodErrors(result.error),
      });
    }

    const {
      name,
      email,
      phone,
      password,
      gender,
      medicalRegistrationNumber,
      qualification,
      specialization,
      yearsOfExperience,
      hospitalName,
      hospitalAddress,
      supportedConsultationModes,
    } = result.data;

    const existingEmail = await User.findOne({ email });
    if (existingEmail) {
      return res.status(409).json({
        success: false,
        message: 'Registration failed. Email or medical registration number already exists.',
        errors: [],
      });
    }

    const normalizedRegNo = medicalRegistrationNumber.trim().toUpperCase();
    const existingReg = await DoctorProfile.findOne({
      medicalRegistrationNumber: normalizedRegNo,
    });
    if (existingReg) {
      return res.status(409).json({
        success: false,
        message: 'A doctor with this medical registration number is already registered.',
        errors: [],
      });
    }

    // Validate & store any uploaded verification documents securely
    const uploadedDocs = [];
    const files = Array.isArray(req.files) ? req.files : [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const sec = validateFileSecurity(file);
      if (!sec.valid) {
        return res.status(400).json({
          success: false,
          message: sec.error || 'Invalid verification document format.',
          errors: [],
        });
      }
      const storageKey = generateStorageKey('doctor-docs', sec.extension);
      const stored = await uploadPrivateFile(file.buffer, storageKey, sec.mimeType);
      uploadedDocs.push({
        docType: i === 0 ? 'REGISTRATION_CERTIFICATE' : i === 1 ? 'QUALIFICATION_CERTIFICATE' : 'OTHER',
        originalFileName: file.originalname,
        storageKey: stored.storageKey,
        storageProvider: stored.provider,
        mimeType: sec.mimeType,
        fileSize: file.size,
      });
    }

    const user = new User({
      name,
      email,
      phone: phone || null,
      passwordHash: password,
      role: 'DOCTOR',
      accountStatus: 'PENDING_APPROVAL',
    });
    await user.save();

    await DoctorProfile.create({
      user: user._id,
      gender: gender || '',
      medicalRegistrationNumber: normalizedRegNo,
      qualification,
      specialization,
      yearsOfExperience,
      hospitalName,
      hospitalAddress,
      supportedConsultationModes,
      verificationDocuments: uploadedDocs,
      approvalStatus: 'PENDING_APPROVAL',
      auditLog: [{ action: 'REGISTERED', performedBy: user._id, timestamp: new Date() }],
    });

    await DoctorAvailability.create({
      doctor: user._id,
      timezone: 'Asia/Kolkata',
      isAcceptingConsultations: true,
      weeklySlots: [],
    });

    return res.status(201).json({
      success: true,
      message:
        'Doctor registration submitted. Your account is pending administrator verification before you can access consultations.',
      data: { user: user.toSafeObject() },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/auth/login
 * Common login for all roles.
 * Returns: access token in body + refresh token in HTTP-only cookie.
 */
async function login(req, res, next) {
  try {
    const result = loginSchema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: formatZodErrors(result.error),
      });
    }

    const { email, password } = result.data;

    // Fetch user WITH passwordHash (excluded by default)
    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      // Generic message — do not reveal whether the email exists
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
        errors: [],
      });
    }

    const passwordValid = await user.comparePassword(password);
    if (!passwordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
        errors: [],
      });
    }

    // Check account status after password verification
    if (user.accountStatus === 'SUSPENDED') {
      return res.status(403).json({
        success: false,
        message: 'Your account has been suspended. Please contact support.',
        errors: [],
      });
    }

    if (user.role === 'PHARMACY' && user.accountStatus === 'PENDING_APPROVAL') {
      return res.status(403).json({
        success: false,
        message:
          'Your pharmacy account is pending approval. You will be able to log in once an administrator has approved it.',
        errors: [],
      });
    }

    // Build token payload (keep it small — only what auth needs)
    const tokenPayload = {
      sub: user._id.toString(),
      role: user.role,
      accountStatus: user.accountStatus,
    };

    const accessToken = generateAccessToken(tokenPayload);
    const refreshToken = generateRefreshToken({ sub: user._id.toString() });

    setRefreshCookie(res, refreshToken);

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      data: {
        user: user.toSafeObject(),
        accessToken,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/auth/refresh
 * Issues a new access token using the refresh token from the cookie.
 * The refresh token is never exposed to JavaScript — it arrives automatically
 * via the cookie, so there is no token to steal from JS memory.
 */
async function refreshToken(req, res, next) {
  try {
    const token = req.cookies?.refreshToken;
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'No refresh token provided',
        errors: [],
      });
    }

    let decoded;
    try {
      decoded = verifyRefreshToken(token);
    } catch {
      clearRefreshCookie(res);
      return res.status(401).json({
        success: false,
        message: 'Refresh token is invalid or expired. Please log in again.',
        errors: [],
      });
    }

    const user = await User.findById(decoded.sub);
    if (!user) {
      clearRefreshCookie(res);
      return res.status(401).json({
        success: false,
        message: 'User not found. Please log in again.',
        errors: [],
      });
    }

    if (user.accountStatus === 'SUSPENDED') {
      clearRefreshCookie(res);
      return res.status(403).json({
        success: false,
        message: 'Your account has been suspended.',
        errors: [],
      });
    }

    const tokenPayload = {
      sub: user._id.toString(),
      role: user.role,
      accountStatus: user.accountStatus,
    };

    const newAccessToken = generateAccessToken(tokenPayload);

    // Rotate refresh token for better security
    const newRefreshToken = generateRefreshToken({ sub: user._id.toString() });
    setRefreshCookie(res, newRefreshToken);

    return res.status(200).json({
      success: true,
      message: 'Token refreshed',
      data: {
        user: user.toSafeObject(),
        accessToken: newAccessToken,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/auth/logout
 * Clears the refresh cookie.
 * The access token will naturally expire after its short lifetime.
 * Future enhancement: maintain a server-side token denylist for instant revocation.
 */
async function logout(req, res, next) {
  try {
    clearRefreshCookie(res);
    return res.status(200).json({
      success: true,
      message: 'Logged out successfully',
      data: null,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/auth/me
 * Returns the authenticated user's profile.
 * Requires: authenticateUser middleware.
 */
async function getMe(req, res, next) {
  try {
    const user = await User.findById(req.user.sub);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
        errors: [],
      });
    }
    return res.status(200).json({
      success: true,
      message: 'User profile retrieved',
      data: { user: user.toSafeObject() },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/auth/change-password
 * Requires: authenticateUser middleware.
 */
async function changePassword(req, res, next) {
  try {
    const result = changePasswordSchema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: formatZodErrors(result.error),
      });
    }

    const { currentPassword, newPassword } = result.data;

    const user = await User.findById(req.user.sub).select('+passwordHash');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found', errors: [] });
    }

    const valid = await user.comparePassword(currentPassword);
    if (!valid) {
      return res.status(401).json({
        success: false,
        message: 'Current password is incorrect',
        errors: [{ field: 'currentPassword', message: 'Current password is incorrect' }],
      });
    }

    user.passwordHash = newPassword; // pre-save hook hashes it
    await user.save();

    // Invalidate existing sessions by clearing cookie
    clearRefreshCookie(res);

    return res.status(200).json({
      success: true,
      message: 'Password changed successfully. Please log in again.',
      data: null,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  registerPatient,
  registerPharmacy,
  registerDoctor,
  login,
  refreshToken,
  logout,
  getMe,
  changePassword,
};
