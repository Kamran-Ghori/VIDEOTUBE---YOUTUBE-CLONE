# YouTube Clone Backend

A production-oriented REST API backend for a YouTube-inspired social video platform built with **Node.js, Express, MongoDB, and Mongoose**.

The project goes beyond basic CRUD: it implements authentication with short-lived access tokens and refresh tokens, Cloudinary media storage, transactional multi-document updates, polymorphic likes, denormalized engagement counters, aggregation pipelines, cursor-based pagination, filtering/sorting, playlists, subscriptions, tweets, comments, watch history, dashboard analytics, and centralized error/response handling.

---

## ✨ Project Overview

This backend powers a YouTube-style application where users can:

- Register and authenticate securely.
- Upload videos and thumbnails to Cloudinary.
- Publish, edit, and delete their own videos.
- Browse videos using cursor-based pagination.
- Filter videos by:
  - **Recent**
  - **Oldest**
  - **Most Liked**
  - **Most Viewed**
- Increment video views.
- Like/unlike videos, comments, and tweets.
- Maintain denormalized like counters for efficient sorting and reads.
- Create, edit, delete, and browse comments.
- Create, edit, delete, and browse tweets.
- Subscribe/unsubscribe to channels.
- View subscribed channels and channel subscribers.
- Create playlists and add/remove videos from playlists.
- Maintain and retrieve watch history.
- Retrieve channel statistics such as:
  - Total videos
  - Total views
  - Total likes
  - Subscriber count
- Manage profile information, avatars, and cover images.
- Refresh access tokens without requiring the user to log in again.
- Receive consistent JSON responses and centralized API errors.

The architecture is designed around **separation of concerns**, **database integrity**, and **read performance**.

---

## 🧰 Technology Stack

| Technology | Purpose |
|---|---|
| **Node.js** | JavaScript runtime for the backend |
| **Express 5** | REST API framework and middleware/routing |
| **MongoDB** | Primary NoSQL database |
| **Mongoose** | ODM, schemas, validation, indexes, model relationships, transactions |
| **JWT (`jsonwebtoken`)** | Access-token and refresh-token authentication |
| **bcrypt** | Password hashing and password verification |
| **Multer** | Multipart/form-data and file uploads |
| **Cloudinary** | Video, thumbnail, avatar, and cover-image storage |
| **mongoose-aggregate-paginate-v2** | Aggregation pagination support |
| **Cookie Parser** | Reading authentication cookies |
| **CORS** | Cross-origin API configuration |
| **dotenv** | Environment-variable configuration |
| **Nodemon** | Development-time server reloads |
| **Prettier** | Code formatting |

---

# 🏗️ High-Level Architecture

```mermaid
flowchart TB
    Client["Frontend / API Client"]
    Express["Express API"]
    Auth["JWT Authentication Middleware"]
    Routes["Express Routers"]
    Controllers["Controllers"]
    Models["Mongoose Models"]
    Mongo["MongoDB"]
    Cloud["Cloudinary"]
    Multer["Multer"]
    Errors["Central Error Handler"]

    Client --> Express
    Express --> Routes
    Routes --> Auth
    Auth --> Controllers
    Routes --> Controllers
    Controllers --> Models
    Models --> Mongo

    Client -->|multipart/form-data| Multer
    Multer --> Controllers
    Controllers -->|upload media| Cloud

    Controllers -->|throw / next(error)| Errors
    Errors --> Client
```

---

# 🧩 Domain / Model Architecture

The data model is intentionally split into focused entities instead of putting everything into one large document.

```mermaid
erDiagram
    USER ||--o{ VIDEO : owns
    USER ||--o{ COMMENT : writes
    USER ||--o{ TWEET : creates
    USER ||--o{ PLAYLIST : owns
    USER ||--o{ SUBSCRIPTION : subscribes
    USER ||--o{ SUBSCRIPTION : channel
    USER ||--o{ LIKE : creates
    VIDEO ||--o{ COMMENT : contains
    VIDEO ||--o{ LIKE : receives
    VIDEO ||--o{ PLAYLIST : included_in
    COMMENT ||--o{ LIKE : receives
    TWEET ||--o{ LIKE : receives

    USER {
        ObjectId _id
        string username
        string email
        string fullname
        string avatar
        string cover_image
        ObjectId[] watch_history
        string refresh_tokens
    }

    VIDEO {
        ObjectId _id
        string video_file
        string thumbnail
        string title
        string description
        number duration
        number views
        number likes
        boolean isPublished
        ObjectId owner
        date createdAt
    }

    COMMENT {
        ObjectId _id
        string content
        ObjectId video
        ObjectId owner
        number likes
        date createdAt
    }

    LIKE {
        ObjectId _id
        ObjectId likedby
        ObjectId video
        ObjectId comment
        ObjectId tweet
        date createdAt
    }

    TWEET {
        ObjectId _id
        ObjectId owner
        string content
        number likes
        date createdAt
    }

    PLAYLIST {
        ObjectId _id
        string name
        string description
        ObjectId[] vidoes
        ObjectId user
    }

    SUBSCRIPTION {
        ObjectId _id
        ObjectId subscribers
        ObjectId channel
        date createdAt
    }
```

### Why the models are separated

- **User** — identity, authentication data, profile data, and watch history.
- **Video** — media metadata, owner, publication state, views, and cached like count.
- **Comment** — comments associated with a video and their cached like count.
- **Tweet** — short-form social posts and their cached like count.
- **Like** — the actual user-to-content like relationship.
- **Playlist** — user-owned collections of videos.
- **Subscription** — a subscriber-to-channel relationship.

---

# ❤️ Like System Design

Likes are implemented using a dedicated `Like` collection.

A single Like document represents **one relationship**:

```text
User ──likes──> Video
User ──likes──> Comment
User ──likes──> Tweet
```

The `Like` model uses optional target fields (`video`, `comment`, `tweet`) with validation that ensures a Like references exactly one target.

### Why keep `likes` on Video / Comment / Tweet?

The `Like` collection answers:

> **Who liked this content?**

The counter on the target document answers:

> **How many total likes does it have?**

For example:

```js
{
    _id: videoId,
    likes: 12500
}
```

This makes queries such as:

```js
Video.find({ isPublished: true })
    .sort({ likes: -1 })
```

fast and practical for **Most Liked** feeds.

Without the counter, the API would repeatedly need to count/aggregate Like documents before sorting.

### Compound + partial unique indexes

The Like model uses:

```js
{ likedby: 1, video: 1 }
{ likedby: 1, comment: 1 }
{ likedby: 1, tweet: 1 }
```

with unique partial indexes.

This provides two major benefits:

1. **Fast lookup** of whether a specific user has liked a specific target.
2. **Database-level duplicate protection** so the same user cannot create the same Like relationship twice.

---

# 🔁 Transaction-Based Like Updates

Like/unlike operations modify multiple pieces of data:

### Like

```text
START TRANSACTION
      |
      +--> Create Like document
      |
      +--> Increment target.likes
      |
     COMMIT
```

### Unlike

```text
START TRANSACTION
      |
      +--> Delete Like document
      |
      +--> Decrement target.likes
      |
     COMMIT
```

If anything fails:

```text
ERROR
  |
 ABORT
  |
Rollback transaction changes
```

This prevents the relationship collection and denormalized counters from becoming inconsistent.

Transactions are also used in other multi-step operations such as account/profile/media workflows where database state and external media changes need careful coordination.

---

# 🔐 Authentication & Authorization

Authentication uses a dual-token JWT strategy.

## Access Token

A short-lived access token contains user identity information used to authorize API requests.

It is read from:

```text
HttpOnly Access_Token cookie
```

or from the standard:

```http
Authorization: Bearer <token>
```

header.

## Refresh Token

A longer-lived refresh token is stored in:

```text
HttpOnly Refresh cookie
```

and its current value is also persisted for the user.

The refresh endpoint validates:

1. The JWT signature.
2. The token's expiration.
3. The user referenced by the token.
4. That the provided token matches the stored refresh token.

A new access token is then issued.

## Password security

Passwords are never stored in plaintext.

The `User` model uses a Mongoose `pre("save")` hook with **bcrypt** to hash passwords before persistence.

Login verifies the submitted password with:

```js
user.isPasswordCorrect(password)
```

which internally uses `bcrypt.compare()`.

## Cookie security

Authentication cookies are configured with:

- `httpOnly`
- `secure`
- `sameSite: "strict"`

This reduces exposure of authentication cookies to client-side scripts and cross-site requests.

---

# 📄 Cursor-Based Pagination

The video listing endpoint does not rely on traditional page-number pagination.

Instead it uses an encoded cursor containing the values required to continue from the last returned record.

The API supports:

```text
recent
oldest
most_liked
most_viewed
```

### Why cursor pagination?

Offset pagination:

```text
page=1
page=2
page=3
```

can become inefficient and unstable as data changes.

Cursor pagination uses the last record from the previous page as the starting point for the next query.

For example, for **Most Liked**:

```text
sort:
likes DESC
_id   DESC
```

and the next page uses a condition equivalent to:

```text
likes < lastLikes
OR
likes == lastLikes AND _id < lastId
```

This also uses a deterministic tie-breaker (`_id`) so records with equal like/view counts are ordered consistently.

### Cursor flow

```mermaid
sequenceDiagram
    participant FE as Frontend
    participant API as Express API
    participant DB as MongoDB

    FE->>API: GET /video/getvideo?sortBy=most_liked&limit=10
    API->>DB: Fetch 11 records
    DB-->>API: 11 records
    API->>API: Keep 10, encode last record as cursor
    API-->>FE: videos + cursor + hasPage

    FE->>API: GET ...?cursor=<encodedCursor>
    API->>API: Decode cursor
    API->>DB: Fetch records after cursor
    DB-->>API: Next 11 records
    API-->>FE: Next videos + next cursor
```

The API deliberately fetches `limit + 1` documents so it can determine whether another page exists without executing a separate count query.

---

# 🔎 Aggregation Pipelines

The project uses MongoDB aggregation extensively rather than relying only on basic `find()` queries.

Examples include:

- Channel statistics.
- Channel video retrieval.
- User video history.
- User playlists.
- User's liked videos.
- Author/channel information enrichment.
- Comment retrieval with video-to-comment `$lookup`.
- Subscription relationships.
- Aggregated counters such as:
  - total likes
  - total views
  - total videos
  - subscriber count

Common stages used include:

```text
$match
$lookup
$unwind
$addFields
$project
$unset
$sort
$limit
```

Example relationship:

```mermaid
flowchart LR
    Like["Like document"]
    Video["Video document"]
    User["User document"]

    Like -->|video ObjectId| Video
    Video -->|owner ObjectId| User

    Like -->|likedby ObjectId| User
```

This allows a request such as "liked videos" to retrieve the actual video documents and enrich them with owner information in a single aggregation flow.

---

# 🗂️ Playlists

Users can create and manage playlists.

Supported functionality includes:

- Create playlist.
- Update playlist.
- Delete playlist.
- Fetch playlists owned by a user.
- Fetch a playlist by ID.
- Add videos with `$addToSet`.
- Remove videos with `$pull`.

Using `$addToSet` prevents duplicate video IDs from being inserted into the same playlist.

---

# 👥 Subscriptions

The platform supports channel subscriptions using a dedicated `Subscription` model.

A subscription stores:

```text
subscriber -> channel
```

This allows the system to answer:

- Who subscribes to a channel?
- Which channels does a user subscribe to?
- Is the current user subscribed?
- How many subscribers does a channel have?

The channel dashboard aggregates subscription documents to produce subscriber statistics.

---

# 💬 Comments

Comments are associated with a specific video and owned by a specific user.

Supported operations include:

- Add comment.
- Update own comment.
- Delete own comment.
- Retrieve video comments.
- Retrieve comment like count.
- Sort comments by:
  - Recent
  - Oldest
  - Most Liked
- Cursor-based comment pagination.

Comment likes use the same Like model and transactional counter pattern as video/tweet likes.

---

# 🐦 Tweets

The project also includes a lightweight social posting system.

Users can:

- Create tweets.
- Fetch their tweets.
- Update their own tweets.
- Delete their own tweets.
- Like/unlike tweets.
- Retrieve tweet like counts.

Tweet content is constrained to a maximum of **280 characters**.

---

# 🕘 Watch History

The `User` model maintains a list of video references representing watch history.

The backend supports:

- Adding a video to watch history.
- Fetching watch history.
- Enriching history entries with author/channel information through aggregation.

---

# ☁️ Media Upload Architecture

File uploads use:

```text
Client
  ↓
Multer
  ↓
Temporary local file
  ↓
Cloudinary upload
  ↓
Cloudinary secure URL stored in MongoDB
  ↓
Temporary local file removed
```

Multer handles multipart form uploads while Cloudinary provides durable media storage.

Supported media flows include:

- Video upload.
- Video thumbnail upload/update.
- Avatar upload.
- Cover-image upload.

Cloudinary public IDs are extracted when replacing/deleting existing media so old assets can be removed.

---

# ⚙️ Middleware Architecture

The project uses several dedicated middleware layers.

### JWT verification

```text
verifyjwt.middleware.js
```

Responsible for:

- Extracting access tokens from cookies or the Authorization header.
- Verifying JWT signatures.
- Loading the authenticated user.
- Attaching the authenticated user to `req.user`.

### Multer

```text
multer.middleware.js
```

Responsible for:

- Multipart file processing.
- Temporary disk storage.
- File-size limits.

### Async handler

```text
async_handler.js
```

Wraps asynchronous controllers and forwards rejected promises into Express:

```text
Controller error
      ↓
async_handler
      ↓
next(error)
      ↓
Central error middleware
```

This avoids repeating `try/catch` around every asynchronous controller.

---

# 🚨 Centralized Error Handling

The project defines a custom `ApiError` class and a centralized Express error middleware.

The handler normalizes common errors such as:

- Mongoose `CastError`
- MongoDB duplicate key (`11000`)
- Mongoose `ValidationError`
- JWT errors
- Multer errors
- Oversized request bodies
- Invalid JSON
- Application-specific `ApiError`s

A consistent error response follows the general shape:

```json
{
  "success": false,
  "statusCode": 404,
  "message": "Video not found"
}
```

Development environments may include the stack trace for debugging, while production responses omit it.

---

# ✅ Centralized API Responses

Successful endpoints use the custom `ApiResponse` class to standardize responses:

```json
{
  "statuscode": 200,
  "message": "Videos sent successfully",
  "data": {},
  "success": true
}
```

This makes the API contract more predictable for frontend consumers.

---

# 📌 Database Indexing Strategy

The project uses indexes deliberately for the application's read patterns.

### Video

```js
{ likes: -1, _id: -1 }
{ views: -1, _id: -1 }
{ createdAt: -1, _id: -1 }
{ createdAt: 1, _id: 1 }
```

These support:

- Most-liked sorting.
- Most-viewed sorting.
- Recent pagination.
- Oldest pagination.

### Comment

```js
{ likes: -1, _id: -1 }
{ createdAt: -1, _id: -1 }
{ createdAt: 1, _id: 1 }
```

### User

Username and full name fields are indexed for common lookup/search patterns.

### Like

Unique partial compound indexes enforce:

```text
(user, video)
(user, comment)
(user, tweet)
```

without cross-conflicting unrelated Like target types.

---

# 🧱 Project Structure

```text
MEGA_PROJECT/
├── public/
│   └── temp/
│
├── src/
│   ├── controllers/
│   │   ├── comment.controllers.js
│   │   ├── dash.controllers.js
│   │   ├── health.controller.js
│   │   ├── like.controllers.js
│   │   ├── playlist.controllers.js
│   │   ├── subscription.controllers.js
│   │   ├── tweet.controllers.js
│   │   ├── user.controllers.js
│   │   └── video.controllers.js
│   │
│   ├── db/
│   │   └── index.js
│   │
│   ├── middlewares/
│   │   ├── error.middleware.js
│   │   ├── multer.middleware.js
│   │   └── verifyjwt.middleware.js
│   │
│   ├── models/
│   │   ├── comment.model.js
│   │   ├── likes.model.js
│   │   ├── playlist.model.js
│   │   ├── subscription.model.js
│   │   ├── tweets.model.js
│   │   ├── user.model.js
│   │   └── video.model.js
│   │
│   ├── routes/
│   │   ├── comment.route.js
│   │   ├── dashboard.route.js
│   │   ├── health.route.js
│   │   ├── like.route.js
│   │   ├── playlist.routes.js
│   │   ├── subscription.route.js
│   │   ├── tweet.route.js
│   │   ├── user.routes.js
│   │   └── video.router.js
│   │
│   ├── utilis/
│   │   ├── api_error.js
│   │   ├── api_response.js
│   │   ├── async_handler.js
│   │   ├── cloudinary.js
│   │   ├── validate_object_id.js
│   │   └── validation.js
│   │
│   ├── app.js
│   ├── constants.js
│   └── index.js
│
├── .env.sample
├── package.json
└── README.md
```

---

# 🔌 API Modules

The API is organized by domain rather than putting everything into a single router.

| Base Path | Responsibility |
|---|---|
| `/users` | Registration, login, logout, token refresh, profiles, authentication, watch history |
| `/video` | Upload, fetch, edit, delete, views, likes, video feeds |
| `/comment` | Create/update/delete comments and comment pagination |
| `/likes` | Toggle likes and retrieve user-liked videos |
| `/tweet` | Tweet CRUD and tweet likes/counts |
| `/playlist` | Playlist CRUD and video management |
| `/subscription` | Subscribe/unsubscribe and subscription queries |
| `/dashboard` | Channel statistics and channel video listing |
| `/health` | Health/status endpoint |

---

# 🚀 Getting Started

## 1. Clone the repository

```bash
git clone <your-repository-url>
cd MEGA_PROJECT
```

## 2. Install dependencies

```bash
npm install
```

## 3. Configure environment variables

Create a `.env` file based on `.env.sample`.

Typical configuration includes:

```env
PORT=
MONGODB_URI=

CORS_ORIGIN=

ACCESS_TOKEN_SECRET=
ACCESS_TOKEN_EXPIRATION=

REFRESH_TOKEN_SECRET=
REFRESH_TOKEN_EXPIRATION=

CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

> Never commit real secrets, credentials, API keys, or production `.env` files.

## 4. Start MongoDB

Use either:

- MongoDB Atlas
- A local MongoDB deployment configured for the features your application uses

## 5. Run the development server

```bash
npm run dev
```

The server starts on:

```text
http://localhost:<PORT>
```

---

# 🔒 Security Considerations

The project includes several security-focused practices:

- Password hashing with bcrypt.
- JWT signature verification.
- Short-lived access token + refresh token separation.
- HttpOnly authentication cookies.
- Secure/SameSite cookie configuration.
- Authenticated route middleware.
- Ownership checks for user-owned resources.
- Input/object ID validation.
- Request size limits.
- Multer file size limits.
- Duplicate relationship protection using unique indexes.
- Centralized error normalization.
- Production stack-trace suppression.

---

# 📈 Design Highlights

This project demonstrates several backend engineering patterns that are useful in real-world systems:

### Denormalization for read performance

Counters such as:

```text
Video.likes
Video.views
Comment.likes
Tweet.likes
```

are stored directly rather than recalculated on every request.

### Transactions for consistency

Operations that modify multiple documents are grouped into MongoDB transactions so partial updates can be rolled back.

### Cursor pagination for scalable feeds

Feeds use deterministic cursors rather than repeatedly skipping large offsets.

### Compound indexes aligned with query patterns

Indexes are designed around the application's actual sort/filter requirements.

### Aggregation for server-side data composition

`$lookup` and related aggregation stages are used to join related MongoDB collections and return frontend-ready data.

### Separation of concerns

The code is divided into:

```text
Routes
   ↓
Controllers
   ↓
Models / Database
```

with middleware and utility layers handling cross-cutting concerns.

---

# 🧠 Backend Concepts Demonstrated

This project is useful as a practical demonstration of:

- REST API design
- Express routing
- Middleware architecture
- JWT authentication
- Access/refresh token flows
- Password hashing
- Mongoose schemas
- Mongoose model relationships
- MongoDB aggregation
- `$lookup`
- `$match`
- `$sort`
- `$limit`
- `$project`
- `$unset`
- `$addFields`
- `$unwind`
- MongoDB transactions
- Compound indexes
- Partial unique indexes
- Cursor-based pagination
- Denormalized counters
- File upload pipelines
- Cloudinary integration
- API error normalization
- Async controller wrappers
- Ownership-based authorization
- Cookie-based authentication
- Input validation
- Database consistency
- Read-performance optimization

---

# 🎯 Project Goal

The goal of this project is not simply to reproduce a video-sharing UI.

It is primarily a **backend engineering project** designed to model the kinds of problems that appear in a real social/video platform:

- How do we authenticate users securely?
- How do we store and serve large media files?
- How do we prevent duplicate likes?
- How do we keep like counters consistent?
- How do we efficiently build "Most Liked" feeds?
- How do we paginate a growing video collection?
- How do we combine data from multiple collections?
- How do we manage subscriptions and playlists?
- How do we handle failures consistently?
- How do we protect database integrity when multiple writes must succeed together?

---

# 📚 Future Improvements

Potential next steps for the platform include:

- Search with text indexes / Atlas Search.
- Full recommendation engine.
- Channel/video engagement analytics.
- Notifications.
- Comment replies / threaded comments.
- Video categories and tags.
- Watch-later functionality.
- More advanced feed ranking.
- Rate limiting.
- Caching with Redis.
- Background media-processing jobs.
- Resumable uploads.
- Automated API documentation with OpenAPI/Swagger.
- Automated tests with Jest/Vitest and Supertest.
- CI/CD pipelines.
- Observability, structured logging, and metrics.

---

# 👨‍💻 Author

**Muhammad Kamran**

Built as a backend-focused YouTube-inspired platform to practice and demonstrate advanced Node.js, Express, MongoDB, and Mongoose engineering concepts.
