import { config } from '../config.js';

const ids = () => (Array.isArray(config.ownerIds) ? config.ownerIds : []);

export const hasOwner = () => ids().length > 0;
export const isOwner = (userId) => ids().includes(userId);
