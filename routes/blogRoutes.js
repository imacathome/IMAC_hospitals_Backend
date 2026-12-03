import express from "express";
import {
  createBlog,
  deleteBlog,
  getAdminBlogById,
  listAdminBlogs,
  updateBlog,
} from "../controller/blogController.js";
import { verifyAdminToken } from "../middlewares/authMiddleware.js";

const router = express.Router();

router.use(verifyAdminToken);

router.get("/", listAdminBlogs);
router.get("/:id", getAdminBlogById);
router.post("/", createBlog);
router.patch("/:id", updateBlog);
router.delete("/:id", deleteBlog);

export default router;
