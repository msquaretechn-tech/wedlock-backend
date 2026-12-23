import express from "express";
import {
  createBlog,
  getAllBlogs,
  getBlogByIdOrSlug,
  updateBlog,
  deleteBlog,
} from "../Controllers/blog.controller.js";
import { isAdminAuthenticated } from "../Middlewares/Admin/isAdminAuthenticated.js";
import { upload } from "../Middlewares/multer.js";

const blogRouter = express.Router();

// Public routes
blogRouter.get("/getAllBlogs", getAllBlogs);
blogRouter.get("/:identifier", getBlogByIdOrSlug);

// Admin routes
blogRouter.post("/createBlog", isAdminAuthenticated, upload.single("image"), createBlog);
blogRouter.put("/updateBlog/:blogId", isAdminAuthenticated, upload.single("image"), updateBlog);
blogRouter.delete("/deleteBlog/:blogId", isAdminAuthenticated, deleteBlog);

export default blogRouter;
