import { HubConnectionBuilder } from "@microsoft/signalr";
import { createContext, useContext, useEffect, useRef, useState } from "react";

const RequestsHubContext = createContext();
const apiUrl = process.env.EXPO_PUBLIC_API_URL;

export const RequestsHubProvider = ({ token, children }) => {
  const connectionRef = useRef(null);
  const [events, setEvents] = useState([]);

  useEffect(() => {
    setEvents([]);
    if (!token) return;
    const newConnection = new HubConnectionBuilder()
      .withUrl(`${apiUrl}/hubs/requests`, {
        accessTokenFactory: () => token.trim(),
      })
      .withAutomaticReconnect()
      .build();

    connectionRef.current = newConnection;

    newConnection.on("NewRequestCreated", (data) => {
      setEvents((prev) => [...prev.slice(-49), { type: "NewRequest", data }]);
    });
    newConnection.on("RequestAccepted", (data) => {
      setEvents((prev) => [...prev.slice(-49), { type: "Accepted", data }]);
    });

    newConnection.on("RequestCompleted", (data) => {
      setEvents((prev) => [...prev.slice(-49), { type: "Completed", data }]);
    });

    newConnection.on("RequestCanceled", (data) => {
      setEvents((prev) => [...prev.slice(-49), { type: "Cancelled", data }]);
    });

    newConnection.on("RequestRejected", (data) => {
      setEvents((prev) => [...prev.slice(-49), { type: "Rejected", data }]);
    });

    void newConnection.start().catch(() => {
      if (__DEV__) console.warn("Request notifications could not connect.");
    });
    return () => {
      newConnection.off("NewRequestCreated");
      newConnection.off("RequestAccepted");
      newConnection.off("RequestCompleted");
      newConnection.off("RequestCanceled");
      newConnection.off("RequestRejected");
      connectionRef.current = null;
      void newConnection.stop().catch(() => {});
    };
  }, [token]);

  return (
    <RequestsHubContext.Provider
      value={{ connection: connectionRef.current, events }}
    >
      {children}
    </RequestsHubContext.Provider>
  );
};
export const useRequestsHub = () => useContext(RequestsHubContext);
