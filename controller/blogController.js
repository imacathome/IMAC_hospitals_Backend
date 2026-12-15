import {
  createBlogPostService,
  deleteBlogPostService,
  getBlogPostByIdService,
  getBlogPostBySlugService,
  getRelatedBlogPostsService,
  listBlogPostsService,
  updateBlogPostService,
  uploadBlogCoverService,
} from "../services/blogService.js";

export const listPublicBlogs = async (req, res, next) => {
  try {
    const posts = await listBlogPostsService(req.query, { publicOnly: true });
    return res.status(200).json({ success: true, response: posts });
  } catch (error) {
    return next(error);
  }
};

export const getPublicBlogBySlug = async (req, res, next) => {
  try {
    const post = await getBlogPostBySlugService(req.params.slug, { publicOnly: true });
    const related = await getRelatedBlogPostsService(req.params.slug, 3);
    return res.status(200).json({
      success: true,
      response: post,
      related,
    });
  } catch (error) {
    return next(error);
  }
};

export const listAdminBlogs = async (req, res, next) => {
  try {
    const posts = await listBlogPostsService(req.query, { publicOnly: false });
    return res.status(200).json({ success: true, response: posts });
  } catch (error) {
    return next(error);
  }
};

export const getAdminBlogById = async (req, res, next) => {
  try {
    const post = await getBlogPostByIdService(req.params.id);
    return res.status(200).json({ success: true, response: post });
  } catch (error) {
    return next(error);
  }
};

export const createBlog = async (req, res, next) => {
  try {
    const post = await createBlogPostService(req.body, req.user, req.ip || "");
    return res.status(201).json({
      success: true,
      message: `Blog saved as ${post.status}`,
      response: post,
    });
  } catch (error) {
    return next(error);
  }
};

export const updateBlog = async (req, res, next) => {
  try {
    const post = await updateBlogPostService(req.params.id, req.body, req.user, req.ip || "");
    return res.status(200).json({
      success: true,
      message: `Blog updated (${post.status})`,
      response: post,
    });
  } catch (error) {
    return next(error);
  }
};

export const uploadBlogCover = async (req, res, next) => {
  try {
    const result = await uploadBlogCoverService(
      { file: req.file, alt: req.body?.alt, title: req.body?.title },
      req.user?.name
    );
    return res.status(201).json({
      success: true,
      message: "Cover image uploaded",
      response: result,
    });
  } catch (error) {
    return next(error);
  }
};

export const deleteBlog = async (req, res, next) => {
  try {
    await deleteBlogPostService(req.params.id, req.user, req.ip || "");
    return res.status(200).json({ success: true, message: "Blog post deleted" });
  } catch (error) {
    return next(error);
  }
};
