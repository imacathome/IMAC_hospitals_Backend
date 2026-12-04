import express from "express";
import {
  createBlog,
  deleteBlog,
  getAdminBlogById,
  listAdminBlogs,
  updateBlog,
  uploadBlogCover,
} from "../controller/blogController.js";
import { verifyAdminToken } from "../middlewares/authMiddleware.js";
import { uploadMedia } from "../middlewares/uploadMiddleware.js";

const router = express.Router();

router.use(verifyAdminToken);

router.post("/upload-cover", uploadMedia.single("file"), uploadBlogCover);
router.get("/", listAdminBlogs);
router.get("/:id", getAdminBlogById);
router.post("/", createBlog);
router.patch("/:id", updateBlog);
router.delete("/:id", deleteBlog);

export default router;
