import {
  changePasswordService,
  createUserService,
  getUserProfileService,
  listUsersService,
  loginUserService,
  logoutUserService,
  refreshUserTokenService,
  resetUserPasswordService,
  updateUserService,
} from "../services/authService.js";

const cookieOptions = (maxAgeMs) => ({
  httpOnly: true,
  sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: maxAgeMs,
});

export const loginUser = async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    const result = await loginUserService({
      email,
      password,
      clientKey: req.ip || "global",
      ip: req.ip || "",
    });

    res.cookie("imacRefreshToken", result.refreshToken, cookieOptions(7 * 24 * 3600 * 1000));
    res.cookie("imacAccessToken", result.accessToken, cookieOptions(3600 * 1000));

    return res.status(200).json({
      success: true,
      message: "Signed in successfully",
      accessToken: result.accessToken,
      user: result.user,
      admin: result.user,
    });
  } catch (error) {
    return next(error);
  }
};

export const refreshToken = async (req, res, next) => {
  try {
    const token = req.cookies?.imacRefreshToken || req.body?.refreshToken;
    const result = await refreshUserTokenService(token);

    res.cookie("imacAccessToken", result.accessToken, cookieOptions(3600 * 1000));

    return res.status(200).json({
      success: true,
      accessToken: result.accessToken,
      user: result.user,
      admin: result.user,
    });
  } catch (error) {
    return next(error);
  }
};

export const logoutUser = async (req, res) => {
  const refresh = req.cookies?.imacRefreshToken || req.body?.refreshToken;
  logoutUserService(refresh);

  res.clearCookie("imacRefreshToken", { path: "/" });
  res.clearCookie("imacAccessToken", { path: "/" });
  return res.status(200).json({
    success: true,
    message: "Signed out",
  });
};

export const getCurrentUser = async (req, res, next) => {
  try {
    const user = await getUserProfileService(req.user.id);
    return res.status(200).json({
      success: true,
      response: user,
    });
  } catch (error) {
    return next(error);
  }
};

export const changePassword = async (req, res, next) => {
  try {
    const { oldPassword, newPassword } = req.body || {};
    const result = await changePasswordService(
      req.user.id,
      { oldPassword, newPassword },
      req.ip || ""
    );

    res.cookie("imacRefreshToken", result.refreshToken, cookieOptions(7 * 24 * 3600 * 1000));
    res.cookie("imacAccessToken", result.accessToken, cookieOptions(3600 * 1000));

    return res.status(200).json({
      success: true,
      message: "Password updated successfully",
      accessToken: result.accessToken,
      user: result.user,
    });
  } catch (error) {
    return next(error);
  }
};

export const listUsers = async (req, res, next) => {
  try {
    const users = await listUsersService();
    return res.status(200).json({ success: true, response: users });
  } catch (error) {
    return next(error);
  }
};

export const createUser = async (req, res, next) => {
  try {
    const result = await createUserService(req.body || {}, req.user, req.ip || "");
    const statusMsg = result.emailDispatch?.simulated
      ? "User created (email simulated — SMTP not configured)"
      : "User created and credentials emailed";

    return res.status(201).json({
      success: true,
      message: statusMsg,
      response: result.user,
      emailDispatch: result.emailDispatch,
      temporaryPassword: result.temporaryPassword,
    });
  } catch (error) {
    return next(error);
  }
};

export const updateUser = async (req, res, next) => {
  try {
    const updated = await updateUserService(req.params.id, req.body || {}, req.user, req.ip || "");
    return res.status(200).json({
      success: true,
      message: "User updated",
      response: updated,
    });
  } catch (error) {
    return next(error);
  }
};

export const resetUserPassword = async (req, res, next) => {
  try {
    const result = await resetUserPasswordService(
      req.params.id,
      req.user,
      req.ip || "",
      req.body?.password || ""
    );
    const statusMsg = result.emailDispatch?.simulated
      ? "Password reset (email simulated — SMTP not configured)"
      : "Temporary password reset and emailed";

    return res.status(200).json({
      success: true,
      message: statusMsg,
      response: result.user,
      emailDispatch: result.emailDispatch,
      temporaryPassword: result.temporaryPassword,
    });
  } catch (error) {
    return next(error);
  }
};
