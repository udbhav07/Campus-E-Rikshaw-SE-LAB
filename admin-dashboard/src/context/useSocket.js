import { createContext, useContext } from 'react';

export const SocketContext = createContext();

/**
 * Gives a component the live connection: { socket, isConnected }. socket is null until the user logs in.
 */
export const useSocket = () => useContext(SocketContext);
