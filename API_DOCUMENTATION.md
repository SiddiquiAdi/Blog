# API Documentation — MERN Stack Dynamic Blog Platform

**Base URL (Local):** `http://localhost:5000/api`  
**Base URL (Production):** `https://<your-backend-domain>/api`

## Standard Response Format

### Success Response
```json
{
  "success": true,
  "message": "Descriptive message",
  "data": {}
}
```

### Error Response
```json
{
  "success": false,
  "message": "Error explanation",
  "errors": ["Optional detailed validation messages"]
}
```

## Headers

| Header | Required For | Example |
| --- | --- | --- |
| `Authorization` | Protected admin routes | `Bearer <jwt_token>` |
| `x-visitor-id` | Like / Unlike / checking liked status | `v_9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d` |
| `Content-Type` | JSON requests | `application/json` |
| `Content-Type` | File upload requests | `multipart/form-data` |

---

## Endpoints Summary

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| GET | `/health` | Public | API health check |
| POST | `/auth/login` | Public (Rate limited) | Admin login |
| GET | `/auth/me` | Admin JWT | Get logged-in admin profile |
| GET | `/blogs` | Public | List blogs with pagination, search & sort |
| GET | `/blogs/:id` | Public | Get single blog with like/comment counts |
| POST | `/blogs` | Admin JWT | Create blog (file upload or external URL) |
| PUT | `/blogs/:id` | Admin JWT | Update blog |
| DELETE | `/blogs/:id` | Admin JWT | Delete blog (+ likes, comments & Cloudinary asset) |
| GET | `/blogs/:id/likes` | Public | Get like count & liked status for visitor |
| POST | `/blogs/:id/like` | Public (Rate limited) | Like a blog |
| DELETE | `/blogs/:id/like` | Public (Rate limited) | Unlike a blog |
| GET | `/blogs/:id/comments` | Public | List comments for a blog |
| POST | `/blogs/:id/comments` | Public (Rate limited) | Add a comment |
| DELETE | `/blogs/:id/comments/:commentId` | Admin JWT | Delete a comment |

---

## 1. Health Check

### `GET /api/health`
- **Auth:** None
- **Status Codes:** `200 OK`
- **Response:**
```json
{
  "success": true,
  "message": "MERN Blog Platform API is running.",
  "environment": "development",
  "timestamp": "2026-12-21T07:50:00.000Z"
}
```

---

## 2. Authentication

### `POST /api/auth/login`
- **Auth:** None
- **Rate Limit:** 15 requests per 15 minutes per IP
- **Request Body:**
```json
{
  "email": "admin@example.com",
  "password": "ChangeMe123!"
}
```
- **Success (`200 OK`):**
```json
{
  "success": true,
  "message": "Admin login successful.",
  "data": {
    "token": "<jwt_token>",
    "admin": {
      "_id": "6766...",
      "name": "Admin",
      "email": "admin@example.com",
      "role": "admin",
      "createdAt": "2026-12-21T07:00:00.000Z"
    }
  }
}
```
- **Error Codes:** `400` (validation error), `401` (invalid credentials), `429` (too many attempts)

### `GET /api/auth/me`
- **Auth:** Required (`Authorization: Bearer <token>`)
- **Success (`200 OK`):**
```json
{
  "success": true,
  "message": "Admin profile fetched.",
  "data": {
    "admin": {
      "_id": "6766...",
      "name": "Admin",
      "email": "admin@example.com",
      "role": "admin"
    }
  }
}
```
- **Error Codes:** `401` (missing/invalid/expired token), `403` (not admin), `404` (admin deleted)

---

## 3. Blogs

### `GET /api/blogs`
- **Auth:** None
- **Query Params:**
  - `page` (default `1`)
  - `limit` (default `6`, max `50`)
  - `search` (case-insensitive title search)
  - `sort` (`newest` | `oldest` | `title`, default `newest`)
- **Success (`200 OK`):**
```json
{
  "success": true,
  "message": "Blogs fetched successfully.",
  "data": {
    "blogs": [
      {
        "_id": "6766...",
        "title": "Getting Started with MERN Stack",
        "description": "Full blog content...",
        "mediaUrl": "https://res.cloudinary.com/...",
        "mediaPublicId": "mern-blog-platform/abc123",
        "mediaType": "image",
        "admin": { "_id": "6766...", "name": "Admin" },
        "likeCount": 5,
        "commentCount": 2,
        "createdAt": "2026-12-21T07:00:00.000Z",
        "updatedAt": "2026-12-21T07:00:00.000Z"
      }
    ],
    "pagination": {
      "currentPage": 1,
      "limit": 6,
      "totalBlogs": 1,
      "totalPages": 1,
      "hasNextPage": false,
      "hasPrevPage": false
    }
  }
}
```

### `GET /api/blogs/:id`
- **Auth:** None
- **Optional Header:** `x-visitor-id` (to compute `liked: true/false`)
- **Success (`200 OK`):** Returns `{ blog }` including `likeCount`, `commentCount`, and `liked`.
- **Error Codes:** `400` (invalid ObjectId), `404` (blog not found)

### `POST /api/blogs`
- **Auth:** Required (Admin JWT)
- **Content-Type:** `multipart/form-data` (for file uploads) OR `application/json` (for external URL / text-only)
- **Fields:**
  - `title` (required, 3–200 chars)
  - `description` (required, min 10 chars)
  - `media` (optional file: JPG, PNG, WEBP, GIF ≤ 10 MB; MP4, WEBM, MOV ≤ 20 MB)
  - `mediaUrl` (optional valid `http://` or `https://` URL)
  - `mediaType` (optional: `image`, `gif`, `video`, `none`)
- **Success (`201 Created`):** `{ blog }`
- **Error Codes:** `400` (validation/file error), `401` (unauthorized), `403` (forbidden), `500` (Cloudinary not configured / upload failed)

### `PUT /api/blogs/:id`
- **Auth:** Required (Admin JWT)
- **Content-Type:** `multipart/form-data` or `application/json`
- **Fields:** Any of `title`, `description`, `media`, `mediaUrl`, `mediaType`, `removeMedia` (`true` to remove attached media)
- **Success (`200 OK`):** `{ blog }`
- **Error Codes:** `400`, `401`, `403`, `404`

### `DELETE /api/blogs/:id`
- **Auth:** Required (Admin JWT)
- **Behavior:** Deletes Cloudinary media (if any), all comments on this blog, all likes on this blog, and the blog document.
- **Success (`200 OK`):** `{ deletedBlogId }`
- **Error Codes:** `400`, `401`, `403`, `404`

---

## 4. Likes

### `GET /api/blogs/:id/likes`
- **Auth:** None
- **Optional Header / Query:** `x-visitor-id` or `?visitorId=...`
- **Success (`200 OK`):**
```json
{
  "success": true,
  "message": "Like info fetched successfully.",
  "data": { "likeCount": 4, "liked": true }
}
```

### `POST /api/blogs/:id/like`
- **Auth:** None (Rate limited: 60 requests / 15 min)
- **Required:** `x-visitor-id` header (or `visitorId` in JSON body), length 4–120 chars
- **Success (`201 Created`):** `{ likeCount, liked: true }`
- **Duplicate Like (`409 Conflict`):**
```json
{
  "success": false,
  "message": "You have already liked this blog.",
  "data": { "likeCount": 4, "liked": true }
}
```
- **Error Codes:** `400` (invalid ID or missing visitor ID), `404` (blog not found), `409` (duplicate like), `429`

### `DELETE /api/blogs/:id/like`
- **Auth:** None (Rate limited: 60 requests / 15 min)
- **Required:** `x-visitor-id` header (or `visitorId` in body/query)
- **Success (`200 OK`):** `{ likeCount, liked: false }`
- **Error Codes:** `400`, `404`, `429`

---

## 5. Comments

### `GET /api/blogs/:id/comments`
- **Auth:** None
- **Success (`200 OK`):**
```json
{
  "success": true,
  "message": "Comments fetched successfully.",
  "data": {
    "comments": [
      {
        "_id": "6766...",
        "blog": "6766...",
        "name": "Rahul",
        "content": "Very clear explanation!",
        "createdAt": "2026-12-21T07:10:00.000Z"
      }
    ],
    "totalComments": 1
  }
}
```

### `POST /api/blogs/:id/comments`
- **Auth:** None (Rate limited: 60 requests / 15 min)
- **Request Body:**
```json
{
  "name": "Rahul",
  "content": "Very helpful article, thanks!"
}
```
- **Validation:** `name` 2–60 chars, `content` 2–1000 chars
- **Success (`201 Created`):** `{ comment }`
- **Error Codes:** `400`, `404`, `429`

### `DELETE /api/blogs/:id/comments/:commentId`
- **Auth:** Required (Admin JWT)
- **Success (`200 OK`):** `{ deletedCommentId }`
- **Error Codes:** `400`, `401`, `403`, `404`


---

## 6. Multiple Media Support & Rich Text Updates

### Blog Document Media Structure
Blogs now store an ordered `media` array alongside legacy single-media fields (`mediaUrl`, `mediaPublicId`, `mediaType`) for full backward compatibility:

```json
{
  "media": [
    {
      "mediaUrl": "https://res.cloudinary.com/.../photo1.jpg",
      "mediaType": "image",
      "publicId": "mern-blog-platform/abc123",
      "originalName": "photo1.jpg"
    },
    {
      "mediaUrl": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      "mediaType": "external",
      "publicId": "",
      "originalName": "Demo Video"
    }
  ]
}
```

Supported `mediaType` values: `image`, `gif`, `video`, `external`.

### New Admin Endpoints
- `GET /api/blogs/admin/all` — List both drafts and published blogs (supports `?status=draft|published`).
- `POST /api/blogs/media/upload` — Upload a single inline image/GIF for the rich text editor.
- `PATCH /api/blogs/:id/publish` — Publish a saved draft.

### Updated `POST /api/blogs` and `PUT /api/blogs/:id` (`multipart/form-data`)
- `media` — 0 to `MAX_MEDIA_FILES` (default `12`) uploaded image, GIF, or video files (`MAX_IMAGE_SIZE_MB=10`, `MAX_VIDEO_SIZE_MB=25`).
- `externalMedia` — JSON array string of external media items: `[{ "mediaUrl": "https://...", "mediaType": "auto|image|gif|video|external", "originalName": "..." }]`.
- `existingMedia` *(PUT only)* — JSON array string of previously saved media items to keep. Any removed Cloudinary `publicId` is automatically deleted from Cloudinary.
- `mediaOrder` *(optional)* — JSON array describing exact display order across `existing`, `file`, and `external` buckets, e.g. `[{ "kind": "existing", "index": 0 }, { "kind": "file", "index": 0 }, { "kind": "external", "index": 0 }]`.
- `status` — `"draft"` or `"published"`.
- `subtitle` & `content` — Short summary and sanitized rich-text HTML.

### Backward Compatibility
If an older blog document only contains `mediaUrl` and `mediaType` (without a `media` array), the backend `normalizeBlogMedia()` helper and frontend `getBlogMediaList()` helper automatically present it as a 1-item `media` array without deleting or altering stored data.
