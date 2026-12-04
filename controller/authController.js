import {
  getAdminConfig,
  loginAdminService,
  logoutAdminService,
  refreshAdminTokenService,
} from "../services/authService.js";

const cookieOptions = (req, maxAgeMs) => {
  const isHttps =
    process.env.NODE_ENV === "production" ||
    req.secure ||
    req.headers["x-forwarded-proto"] === "https";
  return {
    httpOnly: true,
    sameSite: isHttps ? "none" : "lax",
    secure: isHttps,
    path: "/",
    maxAge: maxAgeMs,
  };
};

export const loginAdmin = async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    const result = await loginAdminService({
      email,
      password,
      clientKey: req.ip || "global",
    });

    res.cookie("imacRefreshToken", result.refreshToken, cookieOptions(req, 7 * 24 * 3600 * 1000));
    res.cookie("imacAccessToken", result.accessToken, cookieOptions(req, 3600 * 1000));

    return res.status(200).json({
      success: true,
      message: "Signed in successfully",
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
      admin: result.admin,
    });
  } catch (error) {
    return next(error);
  }
};

export const refreshToken = async (req, res, next) => {
  try {
    const token = req.cookies?.imacRefreshToken || req.body?.refreshToken;
    const result = await refreshAdminTokenService(token);

    res.cookie("imacAccessToken", result.accessToken, cookieOptions(req, 3600 * 1000));

    return res.status(200).json({
      success: true,
      accessToken: result.accessToken,
      admin: result.admin,
    });
  } catch (error) {
    return next(error);
  }
};

export const logoutAdmin = async (req, res) => {
  const refresh = req.cookies?.imacRefreshToken || req.body?.refreshToken;
  logoutAdminService(refresh);

  const clearOpts = cookieOptions(req, 0);
  delete clearOpts.maxAge;
  res.clearCookie("imacRefreshToken", clearOpts);
  res.clearCookie("imacAccessToken", clearOpts);
  return res.status(200).json({
    success: true,
    message: "Signed out",
  });
};

export const getCurrentAdmin = async (req, res) => {
  return res.status(200).json({
    success: true,
    response: getAdminConfig(),
  });
};
