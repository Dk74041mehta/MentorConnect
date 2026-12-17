
function registerVideoSignaling(io, prisma) {
  io.on("connection", (socket) => {
    const user = socket.data.user;

    socket.on("video:join", async ({ requestId } = {}) => {
      try {
        if (!requestId) {
          return socket.emit("video:error", {
            message: "Request ID is required",
          });
        }

        const request = await prisma.mentorshipRequest.findFirst({
          where: {
            id: requestId,
            status: "ACCEPTED",
            OR: [
              { studentId: user.userId },
              { mentorId: user.userId },
            ],
          },
        });

        if (!request) {
          return socket.emit("video:error", {
            message: "You are not authorized for this video call",
          });
        }

        const room = `video:${requestId}`;

        const existingPeers = await io.in(room).fetchSockets();

        await socket.join(room);

        socket.data.videoRooms ??= new Set();
        socket.data.videoRooms.add(room);

        socket.emit("video:existing-peers", {
          requestId,
          peers: existingPeers.map((peer) => peer.id),
        });

        socket.to(room).emit("video:peer-joined", {
          requestId,
          peerId: socket.id,
        });
      } catch (error) {
        console.error("Video Join Error:", error);

        socket.emit("video:error", {
          message: "Unable to join video call",
        });
      }
    });

    socket.on("video:signal", async (data = {}) => {
      try {
        const { requestId, targetSocketId, signal } = data;

        if (!requestId || !targetSocketId || !signal) return;

        const room = `video:${requestId}`;

        if (!socket.rooms.has(room)) return;

        const targetSockets = await io.in(room).fetchSockets();

        const targetExists = targetSockets.some(
          (peer) => peer.id === targetSocketId
        );

        if (!targetExists) return;

        io.to(targetSocketId).emit("video:signal", {
          requestId,
          fromSocketId: socket.id,
          signal,
        });
      } catch (error) {
        console.error("Video Signal Error:", error);
      }
    });

    socket.on("video:leave", (data = {}) => {
      const room = `video:${data.requestId}`;

      if (!socket.rooms.has(room)) return;

      socket.to(room).emit("video:peer-left", {
        requestId: data.requestId,
        peerId: socket.id,
      });

      socket.leave(room);
      socket.data.videoRooms?.delete(room);
    });

    socket.on("disconnect", () => {
      for (const room of socket.data.videoRooms || []) {
        socket.to(room).emit("video:peer-left", {
          requestId: room.replace("video:", ""),
          peerId: socket.id,
        });
      }
    });
  });
}

export default registerVideoSignaling;
