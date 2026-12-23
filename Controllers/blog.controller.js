import fs from "fs";
import { Op } from "sequelize";
import Blog from "../Models/blogs.model.js";
import { catchAsyncError } from "../Middlewares/catchAsyncError.js";
import errorhandler from "../Utils/errorhandler.js";
import { uploadCloudinary, deleteCloudinary } from "../Utils/cloudinary.js";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const buildSlug = (text) =>
  String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

const ensureUniqueSlug = async (rawSlug, excludeBlogId = null) => {
  const base = buildSlug(rawSlug) || `blog-${Date.now().toString(36)}`;
  let candidate = base;
  let counter = 1;

  while (true) {
    const where = excludeBlogId
      ? { slug: candidate, blogId: { [Op.ne]: excludeBlogId } }
      : { slug: candidate };
    const existing = await Blog.findOne({ where, attributes: ["blogId"] });
    if (!existing) return candidate;
    candidate = `${base}-${counter++}`;
  }
};

const parseKeywords = (raw) => {
  if (raw === undefined || raw === null || raw === "") return [];
  if (Array.isArray(raw)) {
    return raw.map((k) => String(k).trim()).filter(Boolean);
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed.map((k) => String(k).trim()).filter(Boolean);
        }
      } catch {
        // Fall through to comma-separated parsing
      }
    }
    return trimmed
      .split(",")
      .map((k) => k.trim())
      .filter(Boolean);
  }
  return [];
};

const parseBoolean = (val, defaultVal = true) => {
  if (val === undefined || val === null || val === "") return defaultVal;
  if (typeof val === "boolean") return val;
  if (typeof val === "string") {
    const normalized = val.trim().toLowerCase();
    if (normalized === "true" || normalized === "1") return true;
    if (normalized === "false" || normalized === "0") return false;
  }
  return Boolean(val);
};

const cleanupTempFile = (filePath) => {
  if (filePath && fs.existsSync(filePath)) {
    try {
      fs.unlinkSync(filePath);
    } catch {
      // Ignore cleanup failure
    }
  }
};

const uploadSingleImage = async (file) => {
  if (!file?.path) return null;
  const uploaded = await uploadCloudinary(file.path);
  if (!uploaded || (!uploaded.secure_url && !uploaded.url)) {
    cleanupTempFile(file.path);
    throw new errorhandler("Failed to upload blog image", 500);
  }
  return {
    image: uploaded.secure_url || uploaded.url,
    imagePublicId: uploaded.public_id || null,
  };
};

// CREATE: POST /api/v1/blogs/createBlog
export const createBlog = catchAsyncError(async (req, res, next) => {
  const { title, description, keywords, slug, content, url, position, isPublished } = req.body;

  if (!title || !description || !content) {
    cleanupTempFile(req.file?.path);
    return next(new errorhandler("Title, description, and content are required", 400));
  }

  let imageData = { image: null, imagePublicId: null };
  try {
    if (req.file) {
      imageData = await uploadSingleImage(req.file);
    } else if (typeof req.body.image === "string" && req.body.image.trim()) {
      imageData.image = req.body.image.trim();
    }

    const finalSlug = await ensureUniqueSlug(slug || title);
    const parsedPosition = Number.isFinite(Number(position)) ? Number(position) : 0;

    const blog = await Blog.create({
      title: String(title).trim(),
      description: String(description).trim(),
      keywords: parseKeywords(keywords),
      slug: finalSlug,
      content: String(content),
      image: imageData.image,
      imagePublicId: imageData.imagePublicId,
      url: url ? String(url).trim() : null,
      position: parsedPosition,
      isPublished: parseBoolean(isPublished, true),
    });

    return res.status(201).json({
      success: true,
      message: "Blog created successfully",
      data: blog,
    });
  } catch (err) {
    cleanupTempFile(req.file?.path);
    return next(err instanceof errorhandler ? err : new errorhandler(err.message, 500));
  }
});

// READ ALL: GET /api/v1/blogs/getAllBlogs
export const getAllBlogs = catchAsyncError(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 10));
  const offset = (page - 1) * limit;
  const { search, isPublished, includeContent } = req.query;

  const where = {};

  if (isPublished === "true" || isPublished === "false") {
    where.isPublished = isPublished === "true";
  } else if (isPublished !== "all") {
    // Default public listing returns published blogs unless ?isPublished=all is requested
    where.isPublished = true;
  }

  if (search && String(search).trim()) {
    const q = `%${String(search).trim()}%`;
    where[Op.or] = [
      { title: { [Op.iLike]: q } },
      { description: { [Op.iLike]: q } },
    ];
  }

  const attributes =
    includeContent === "false" ? { exclude: ["content"] } : undefined;

  const { count, rows } = await Blog.findAndCountAll({
    where,
    attributes,
    order: [
      ["position", "ASC"],
      ["createdAt", "DESC"],
    ],
    limit,
    offset,
  });

  return res.status(200).json({
    success: true,
    message: "Blogs fetched successfully",
    data: rows,
    pagination: {
      total: count,
      page,
      limit,
      totalPages: Math.ceil(count / limit),
    },
  });
});

// READ ONE: GET /api/v1/blogs/:identifier (accepts blogId UUID or slug)
export const getBlogByIdOrSlug = catchAsyncError(async (req, res, next) => {
  const { identifier } = req.params;
  if (!identifier) {
    return next(new errorhandler("Blog identifier is required", 400));
  }

  const where = UUID_REGEX.test(identifier)
    ? { blogId: identifier }
    : { slug: identifier.toLowerCase() };

  const blog = await Blog.findOne({ where });
  if (!blog) {
    return next(new errorhandler("Blog not found", 404));
  }

  return res.status(200).json({
    success: true,
    message: "Blog fetched successfully",
    data: blog,
  });
});

// UPDATE: PUT /api/v1/blogs/updateBlog/:blogId
export const updateBlog = catchAsyncError(async (req, res, next) => {
  const { blogId } = req.params;

  if (!UUID_REGEX.test(blogId)) {
    cleanupTempFile(req.file?.path);
    return next(new errorhandler("Invalid blogId", 400));
  }

  const blog = await Blog.findOne({ where: { blogId } });
  if (!blog) {
    cleanupTempFile(req.file?.path);
    return next(new errorhandler("Blog not found", 404));
  }

  try {
    const updates = {};
    const { title, description, keywords, slug, content, url, position, isPublished } = req.body;

    if (title !== undefined) updates.title = String(title).trim();
    if (description !== undefined) updates.description = String(description).trim();
    if (content !== undefined) updates.content = String(content);
    if (keywords !== undefined) updates.keywords = parseKeywords(keywords);
    if (url !== undefined) updates.url = url ? String(url).trim() : null;
    if (position !== undefined && Number.isFinite(Number(position))) {
      updates.position = Number(position);
    }
    if (isPublished !== undefined) {
      updates.isPublished = parseBoolean(isPublished, blog.isPublished);
    }

    if (slug !== undefined && String(slug).trim()) {
      updates.slug = await ensureUniqueSlug(slug, blogId);
    }

    if (req.file) {
      const newImg = await uploadSingleImage(req.file);
      if (blog.imagePublicId) {
        await deleteCloudinary(blog.imagePublicId).catch(() => null);
      }
      updates.image = newImg.image;
      updates.imagePublicId = newImg.imagePublicId;
    } else if (typeof req.body.image === "string") {
      updates.image = req.body.image.trim() || null;
    }

    await blog.update(updates);

    return res.status(200).json({
      success: true,
      message: "Blog updated successfully",
      data: blog,
    });
  } catch (err) {
    cleanupTempFile(req.file?.path);
    return next(err instanceof errorhandler ? err : new errorhandler(err.message, 500));
  }
});

// DELETE: DELETE /api/v1/blogs/deleteBlog/:blogId
export const deleteBlog = catchAsyncError(async (req, res, next) => {
  const { blogId } = req.params;

  if (!UUID_REGEX.test(blogId)) {
    return next(new errorhandler("Invalid blogId", 400));
  }

  const blog = await Blog.findOne({ where: { blogId } });
  if (!blog) {
    return next(new errorhandler("Blog not found", 404));
  }

  if (blog.imagePublicId) {
    await deleteCloudinary(blog.imagePublicId).catch(() => null);
  }

  await blog.destroy();

  return res.status(200).json({
    success: true,
    message: "Blog deleted successfully",
  });
});
