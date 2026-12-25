import React, { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { API_URL } from '../api';
import { auth, onAuthStateChanged } from '../firebaseConfig';
import { SocketContext } from './useSocket';

const RETRY_DELAY_MS = 5000;

// Socket.IO calls this before every connection attempt, so a reconnect always sends a fresh token.
const sendToken = async (callback) => {
  try {
    callback({ token: await auth.currentUser.getIdToken() });
  } catch (err) {
    console.error('Could not get a login token:', err);
    callback({}); // the server rejects this attempt, and connect_error below retries it
  }
};

/**
 * Keeps one live connection to the server open while a user is logged in.
 */
export const SocketProvider = ({ children }) => {
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    let currentSocket = null;
    let retryTimer = null;

    const closeSocket = () => {
      clearTimeout(retryTimer);
      currentSocket?.close();
      currentSocket = null;
    };

    const openSocket = () => {
      const newSocket = io(API_URL, { auth: sendToken });
      newSocket.on('connect', () => setIsConnected(true));
      newSocket.on('disconnect', () => setIsConnected(false));
      newSocket.on('connect_error', () => {
        // Socket.IO retries network failures by itself, but not when the server rejected the login.
        if (!newSocket.active) retryTimer = setTimeout(() => newSocket.connect(), RETRY_DELAY_MS);
      });
      currentSocket = newSocket;
      setSocket(newSocket);
    };

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      closeSocket();
      setSocket(null);
      setIsConnected(false);
      if (user) openSocket();
    });

    return () => {
      unsubscribe();
      closeSocket();
    };
  }, []);

  return (
    <SocketContext.Provider value={{ socket, isConnected }}>
      {children}
    </SocketContext.Provider>
  );
};
