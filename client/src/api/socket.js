import { io } from 'socket.io-client';
import { API_BASE } from './http';

export const socket = io(API_BASE, { autoConnect: true });
