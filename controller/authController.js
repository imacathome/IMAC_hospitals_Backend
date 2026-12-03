import {
  getAdminConfig,
  loginAdminService,
  logoutAdminService,
  refreshAdminTokenService,
} from "../services/authService.js";

const cookieOptions = (maxAgeMs) => ({
  httpOnly: true,
  sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: maxAgeMs,
});

export const loginAdmin = async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    const result = await loginAdminService({
      email,
      password,
      clientKey: req.ip || "global",
    });

    res.cookie("imacRefreshToken", result.refreshToken, cookieOptions(7 * 24 * 3600 * 1000));
    res.cookie("imacAccessToken", result.accessToken, cookieOptions(3600 * 1000));

    return res.status(200).json({
      success: true,
      message: "Signed in successfully",
      accessToken: result.accessToken,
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

    res.cookie("imacAccessToken", result.accessToken, cookieOptions(3600 * 1000));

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

  res.clearCookie("imacRefreshToken", { path: "/" });
  res.clearCookie("imacAccessToken", { path: "/" });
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
