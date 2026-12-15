import express from "express";
import {
  createBlog,
  deleteBlog,
  getAdminBlogById,
  listAdminBlogs,
  updateBlog,
  uploadBlogCover,
} from "../controller/blogController.js";
import { requireAccess, verifyAuthToken } from "../middlewares/authMiddleware.js";
import { uploadMedia } from "../middlewares/uploadMiddleware.js";

const router = express.Router();

router.use(verifyAuthToken);

router.post(
  "/upload-cover",
  requireAccess("blog", "write"),
  uploadMedia.single("file"),
  uploadBlogCover
);
router.get("/", requireAccess("blog", "read"), listAdminBlogs);
router.get("/:id", requireAccess("blog", "read"), getAdminBlogById);
router.post("/", requireAccess("blog", "write"), createBlog);
router.patch("/:id", requireAccess("blog", "modify"), updateBlog);
router.delete("/:id", requireAccess("blog", "delete"), deleteBlog);

export default router;
