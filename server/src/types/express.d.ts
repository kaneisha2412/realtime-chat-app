declare global {
  namespace Express {
    interface Request {
      user?: { id: string; email: string; username: string; displayName: string; isGuest: boolean };
    }
  }
}

export {};
