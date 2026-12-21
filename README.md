# MentorConnect – 1-on-1 Mentorship Platform

MentorConnect is a full-stack web application designed to connect students with mentors through real-time online mentorship sessions.

The platform provides an interactive workspace where students and mentors can communicate, collaborate on code, attend video calls, and manage mentorship sessions.

## 🚀 Live Demo

- **Frontend:** https://mentor-connect-tawny-one.vercel.app 
- **Backend:** https://mentorconnect-backend-li24.onrender.com
- **GitHub Repository:** https://github.com/Dk74041mehta/MentorConnect

## ✨ Key Features

### 👨‍🎓 Student Dashboard
- Browse and connect with mentors.
- Send mentorship requests.
- Manage mentorship sessions.
- Access the mentorship workspace.
- View session history.

### 👨‍🏫 Mentor Dashboard
- Manage incoming mentorship requests.
- Accept or reject requests.
- Manage active mentorship sessions.
- Start and end mentorship sessions.
- View completed sessions.

### 💻 Collaborative Code Editor
- Real-time collaborative code editing.
- Support for multiple programming languages.
- Execute code through an integrated code execution API.
- View execution output.

### 📹 Video Calling
- Real-time video communication.
- Microphone and camera controls.
- WebRTC-based peer-to-peer communication.
- Socket.IO-based signaling.

### 💬 Real-Time Chat
- Instant messaging between student and mentor.
- Real-time message updates.
- Chat within the mentorship workspace.

### 📚 Session History
- Track completed mentorship sessions.
- View session details.
- Monitor mentorship activity.

### 🔐 Authentication & Authorization
- User registration and login.
- JWT-based authentication.
- Role-based access for students and mentors.
- Protected routes.

## 🛠️ Technologies Used

### Frontend
- React.js
- Vite
- JavaScript
- CSS
- Monaco Editor
- Socket.IO Client

### Backend
- Node.js
- Express.js
- Socket.IO
- WebRTC
- JWT Authentication
- bcryptjs

### Database
- PostgreSQL
- Supabase
- Prisma ORM

### Deployment & Tools
- Git & GitHub
- Vercel
- Render
- VS Code

## 🏗️ Project Architecture

MentorConnect follows a client-server architecture.

1. React frontend handles the user interface.
2. Express backend manages APIs and business logic.
3. PostgreSQL stores application data.
4. Prisma ORM handles database operations.
5. Socket.IO enables real-time communication and collaboration.
6. WebRTC enables peer-to-peer video communication.

## 🔄 Application Workflow

1. Users register or log in.
2. Students explore mentors and send mentorship requests.
3. Mentors accept or reject requests.
4. An accepted request allows the mentorship session to begin.
5. Students and mentors enter the mentorship workspace.
6. They communicate through video calling, chat, and collaborative code editing.
7. Mentors can complete the mentorship session.
8. Session information is available in session history.

## 📂 Project Structure

MentorConnect/
│
├── client/
│   ├── src/
│   ├── public/
│   └── package.json
│
├── server/
│   ├── src/
│   ├── prisma/
│   └── package.json
│
└── README.md
```

## 🎯 Project Objective

The main objective of MentorConnect is to provide a centralized online platform where students can receive personalized guidance from mentors through real-time communication and practical coding collaboration.

## 👨‍💻 Developer

**Dilip Mehta**

B.Tech – Computer Science & Engineering

---

⭐ If you find this project interesting, feel free to explore the repository!
