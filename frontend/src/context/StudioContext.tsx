import React, { useCallback, useEffect, useState } from "react";
import {
  api,
  getStoredToken,
  getStoredWorkspaceId,
  setStoredToken,
  setStoredWorkspaceId,
} from "@/lib/api";
import { StudioContext } from "@/context/useStudio";
import type { User, Workspace } from "@/types";

export function StudioProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [activeWorkspaceId, setActiveWsId] = useState<string | null>(
    getStoredWorkspaceId()
  );
  const [loading, setLoading] = useState(true);

  const loadWorkspaces = useCallback(async () => {
    const list = await api.listWorkspaces();
    setWorkspaces(list);
    if (list.length > 0) {
      const saved = getStoredWorkspaceId();
      const valid = list.find((w) => w.id === saved) ?? list[0];
      setActiveWsId(valid.id);
      setStoredWorkspaceId(valid.id);
    }
  }, []);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const me = await api.me();
        setUser(me);
        await loadWorkspaces();
      } catch {
        setStoredToken(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    })();
  }, [loadWorkspaces]);

  const enterDemoSession = useCallback(async () => {
    const res = await api.demoAuth();
    setStoredToken(res.access_token);
    setUser(res.user);
    await loadWorkspaces();
  }, [loadWorkspaces]);

  const loginUser = useCallback(
    async (email: string, password: string) => {
      const res = await api.login(email, password);
      setStoredToken(res.access_token);
      setUser(res.user);
      await loadWorkspaces();
    },
    [loadWorkspaces]
  );

  const registerUser = useCallback(
    async (name: string, email: string, password: string) => {
      const res = await api.register(name, email, password);
      setStoredToken(res.access_token);
      setUser(res.user);
      await loadWorkspaces();
    },
    [loadWorkspaces]
  );

  const logout = useCallback(() => {
    setStoredToken(null);
    setStoredWorkspaceId(null);
    setUser(null);
    setWorkspaces([]);
    setActiveWsId(null);
  }, []);

  const selectWorkspace = useCallback((id: string) => {
    setActiveWsId(id);
    setStoredWorkspaceId(id);
  }, []);

  const activeWorkspace =
    workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0] ?? null;

  return (
    <StudioContext.Provider
      value={{
        user,
        workspaces,
        activeWorkspace,
        loading,
        setActiveWorkspaceId: selectWorkspace,
        refreshWorkspaces: loadWorkspaces,
        enterDemoSession,
        loginUser,
        registerUser,
        logout,
      }}
    >
      {children}
    </StudioContext.Provider>
  );
}
