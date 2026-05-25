# TAFE Backend - Phase 1 MVP - Complete Setup Guide

## Overview
This package contains all source code files for the TAFE backend API. The backend is built with Node.js, Express, TypeScript, PostgreSQL, and Socket.io for real-time messaging.

## Files Provided

### Configuration Files
1. **TAFE-backend-package.json** → Copy to `backend/package.json`
   - All npm dependencies and scripts

2. **TAFE-backend-tsconfig.json** → Copy to `backend/tsconfig.json`
   - TypeScript compiler configuration

3. **TAFE-backend-.env.example** → Copy to `backend/.env.example` and then to `backend/.env`
   - Environment variables template

### Source Code (Copy to `backend/src/`)

#### Main Entry Point
- **TAFE-backend-index.ts** → `src/index.ts`
  - Express app initialization, Socket.io setup, route registration

#### Configuration (`src/config/`)
- **TAFE-backend-database.ts** → `src/config/database.ts`
  - PostgreSQL connection, Sequelize ORM setup, model sync

#### Models (`src/models/`)
- **TAFE-backend-User.ts** → `src/models/User.ts`
  - User table schema (TAFE ID, phone, public key, privacy level)

- **TAFE-backend-FriendRequest.ts** → `src/models/FriendRequest.ts`
  - Friend request schema (pending/accepted/rejected/expired)

- **TAFE-backend-Chat.ts** → `src/models/Chat.ts`
  - Chat schema (direct/group, participants, encryption session)

- **TAFE-backend-Message.ts** → `src/models/Message.ts`
  - Message schema (encrypted content, media, status)

#### Middleware (`src/middleware/`)
- **TAFE-backend-authMiddleware.ts** → `src/middleware/authMiddleware.ts`
  - JWT token verification, user context attachment

- **TAFE-backend-errorHandler.ts** → `src/middleware/errorHandler.ts`
  - Centralized error handling and response formatting

#### Utilities (`src/utils/`)
- **TAFE-backend-cryptoUtils.ts** → `src/utils/cryptoUtils.ts`
  - TAFE ID generation (crypto-secure random + timestamp)
  - Password hashing (bcryptjs)
  - JWT token generation & verification
  - Encryption key generation

#### Services (`src/services/`)
- **TAFE-backend-socketService.ts** → `src/services/socketService.ts`
  - Socket.io real-time event handlers
  - Join/leave chat, message send, typing indicators, read receipts

#### Routes (`src/routes/`)
- **TAFE-backend-authRoutes.ts** → `src/routes/auth.ts`
  - POST /register - User registration with TAFE ID generation
  - POST /login - Phone-based login

- **TAFE-backend-userRoutes.ts** → `src/routes/user.ts`
  - GET /search?tafe_id=TAFE-XXXX - Search users by TAFE ID
  - GET /:id - Get user profile
  - PUT /:id - Update profile

- **TAFE-backend-friendRoutes.ts** → `src/routes/friendRequests.ts`
  - POST /request - Send friend request
  - PUT /request/:id/accept - Accept request
  - PUT /request/:id/reject - Reject request
  - GET /requests - Get pending requests

- **TAFE-backend-chatRoutes.ts** → `src/routes/chat.ts`
  - GET / - List user chats
  - POST / - Create direct chat
  - GET /:id - Get chat details

- **TAFE-backend-messageRoutes.ts** → `src/routes/message.ts`
  - POST / - Send encrypted message
  - GET /chat/:chatId - Get chat messages
  - PUT /:id/status - Update message status (delivered/read)

## Setup Instructions

### Step 1: Create Project Structure
```bash
# Create directories
mkdir -p C:\TAFE\backend\src\config
mkdir -p C:\TAFE\backend\src\services
mkdir -p C:\TAFE\backend\src\routes
mkdir -p C:\TAFE\backend\src\models
mkdir -p C:\TAFE\backend\src\middleware
mkdir -p C:\TAFE\backend\src\utils
mkdir -p C:\TAFE\backend\migrations
mkdir -p C:\TAFE\frontend\src
mkdir -p C:\TAFE\mobile
mkdir -p C:\TAFE\docs
```

### Step 2: Copy Configuration Files
```bash
# Copy to backend root
cp TAFE-backend-package.json C:\TAFE\backend\package.json
cp TAFE-backend-tsconfig.json C:\TAFE\backend\tsconfig.json
cp TAFE-backend-.env.example C:\TAFE\backend\.env
```

### Step 3: Copy Source Files

**Configuration:**
```bash
cp TAFE-backend-database.ts C:\TAFE\backend\src\config\database.ts
```

**Models:**
```bash
cp TAFE-backend-User.ts C:\TAFE\backend\src\models\User.ts
cp TAFE-backend-FriendRequest.ts C:\TAFE\backend\src\models\FriendRequest.ts
cp TAFE-backend-Chat.ts C:\TAFE\backend\src\models\Chat.ts
cp TAFE-backend-Message.ts C:\TAFE\backend\src\models\Message.ts
```

**Middleware:**
```bash
cp TAFE-backend-authMiddleware.ts C:\TAFE\backend\src\middleware\authMiddleware.ts
cp TAFE-backend-errorHandler.ts C:\TAFE\backend\src\middleware\errorHandler.ts
```

**Utilities:**
```bash
cp TAFE-backend-cryptoUtils.ts C:\TAFE\backend\src\utils\cryptoUtils.ts
```

**Services:**
```bash
cp TAFE-backend-socketService.ts C:\TAFE\backend\src\services\socketService.ts
```

**Routes:**
```bash
cp TAFE-backend-authRoutes.ts C:\TAFE\backend\src\routes\auth.ts
cp TAFE-backend-userRoutes.ts C:\TAFE\backend\src\routes\user.ts
cp TAFE-backend-friendRoutes.ts C:\TAFE\backend\src\routes\friendRequests.ts
cp TAFE-backend-chatRoutes.ts C:\TAFE\backend\src\routes\chat.ts
cp TAFE-backend-messageRoutes.ts C:\TAFE\backend\src\routes\message.ts
```

**Main:**
```bash
cp TAFE-backend-index.ts C:\TAFE\backend\src\index.ts
```

### Step 4: Install Dependencies
```bash
cd C:\TAFE\backend
npm install
```

### Step 5: Setup PostgreSQL Database
```bash
# Create database
createdb tafe_dev

# Update .env with your database URL
# DATABASE_URL=postgresql://your_user:your_password@localhost:5432/tafe_dev
```

### Step 6: Run Development Server
```bash
npm run dev
```

The server will start on http://localhost:3000

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user with TAFE ID
- `POST /api/auth/login` - Login with phone & password

### Users
- `GET /api/users/search?tafe_id=TAFE-XXXX` - Search by TAFE ID
- `GET /api/users/:id` - Get user profile
- `PUT /api/users/:id` - Update profile

### Friend Requests
- `POST /api/friends/request` - Send friend request
- `PUT /api/friends/request/:id/accept` - Accept request
- `PUT /api/friends/request/:id/reject` - Reject request
- `GET /api/friends/requests` - Get pending requests

### Chats
- `GET /api/chats` - List user's chats
- `POST /api/chats` - Create direct chat
- `GET /api/chats/:id` - Get chat details

### Messages
- `POST /api/messages` - Send encrypted message
- `GET /api/messages/chat/:chatId` - Get chat messages
- `PUT /api/messages/:id/status` - Update message status

### WebSocket Events
- `join-chat` - Join a chat room
- `message-send` - Send real-time message
- `message-read` - Mark message as read
- `user-typing` - User is typing
- `user-stopped-typing` - User stopped typing
- `leave-chat` - Leave chat room

## Key Features Implemented (Phase 1)

✅ **User Registration & TAFE ID Generation**
- Unique 10-character TAFE ID (crypto-secure random + timestamp)
- Phone-based registration

✅ **Authentication**
- JWT token-based auth
- Password hashing with bcryptjs
- Login/Register endpoints

✅ **User Search**
- Search users by TAFE ID globally
- View user profile with privacy level

✅ **Friend Request System**
- Send friend requests
- Accept/reject requests
- Privacy level support (open/request/private)
- Track request status (pending/accepted/rejected)

✅ **Chat System**
- Create direct chats between users
- List user chats
- Encryption session initialization (placeholder for Signal Protocol)

✅ **Messaging**
- Send encrypted messages (encrypted content as blob)
- Fetch chat history
- Message status tracking (sent/delivered/read)
- Real-time messaging via Socket.io

✅ **Real-time Communication**
- Socket.io event handlers for live messaging
- Typing indicators
- Message delivery receipts
- Online/offline status

## Next Steps (Phase 2+)

- [ ] Integrate Signal Protocol for actual E2EE
- [ ] Add voice messages & recording
- [ ] Implement group chats
- [ ] Add status/stories feature
- [ ] Voice/video call infrastructure
- [ ] Media upload & storage (AWS S3)
- [ ] Desktop app support
- [ ] Live location sharing

## Database Schema

```sql
CREATE TABLE users (
  id UUID PRIMARY KEY,
  tafe_id VARCHAR(10) UNIQUE,
  phone VARCHAR(20) UNIQUE,
  password_hash TEXT,
  public_key TEXT,
  profile_pic VARCHAR,
  privacy_level ENUM('open', 'request', 'private'),
  created_at TIMESTAMP,
  updated_at TIMESTAMP
);

CREATE TABLE friend_requests (
  id UUID PRIMARY KEY,
  sender_id UUID REFERENCES users(id),
  receiver_id UUID REFERENCES users(id),
  status ENUM('pending', 'accepted', 'rejected', 'expired'),
  created_at TIMESTAMP,
  updated_at TIMESTAMP
);

CREATE TABLE chats (
  id UUID PRIMARY KEY,
  type ENUM('direct', 'group'),
  participants UUID[],
  encryption_session JSONB,
  created_at TIMESTAMP,
  updated_at TIMESTAMP
);

CREATE TABLE messages (
  id UUID PRIMARY KEY,
  chat_id UUID REFERENCES chats(id),
  sender_id UUID REFERENCES users(id),
  encrypted_content TEXT,
  media_url VARCHAR,
  message_type ENUM('text', 'image', 'video', 'voice', 'location', 'document'),
  status ENUM('sent', 'delivered', 'read'),
  created_at TIMESTAMP,
  updated_at TIMESTAMP
);
```

## Troubleshooting

**Database Connection Error**
- Ensure PostgreSQL is running
- Check DATABASE_URL in .env
- Verify database exists: `psql -l`

**Port Already in Use**
- Change PORT in .env file
- Or kill process: `netstat -ano | findstr :3000`

**Module Not Found**
- Run `npm install` again
- Clear node_modules: `rm -rf node_modules && npm install`

**TypeScript Errors**
- Ensure TypeScript is installed: `npm install -D typescript`
- Run `npm run build` to check compilation

## Support
For issues or questions, refer to the main TAFE documentation in `C:\TAFE\docs\`
