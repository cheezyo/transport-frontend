import React from "react";
import { Link, Route, Routes } from "react-router-dom";
import { useAuth, AuthProvider } from "./auth/AuthProvider";
import LoginPage from "./pages/Login";
import TripsPage from "./pages/Trips";
import DriverList from "./pages/drivers/DriverList";
import DriverShow from "./pages/drivers/DriverShow";
import LocationList from "./pages/locations/LocationList";
import CustomersList from "./pages/customers/CustomersList";
import CustomerShow from "./pages/customers/CustomerShow";
import Protected from "./auth/ProtectedRoute";
import { AppShell, Group, Button, Badge } from "@mantine/core";
import FlightSearch from "./pages/FlightSearch";
import FlightETA from "./pages/FlightETA";
import DisplayBoard from "./pages/DisplayBoard";

function Nav() {
  const { isAuthenticated, logout, user } = useAuth();
  if (!isAuthenticated) return null;

  const display =
    user?.name || user?.username || user?.email || "Innlogget bruker";

  return (
    <AppShell.Header>
      <Group px="md" h="100%" justify="space-between">
        <Group gap="sm">
          <Button component={Link} to="/" variant="subtle">
            Trips
          </Button>
          <Button component={Link} to="/customers" variant="subtle">
            Customers
          </Button>
          <Button component={Link} to="/locations" variant="subtle">
            Locations
          </Button>
          <Button component={Link} to="/drivers" variant="subtle">
            Drivers
          </Button>
        </Group>
        <Group gap="sm">
          <Badge variant="light" radius="sm">
            {display}
          </Badge>
          <Button onClick={logout} variant="filled" color="dark" size="sm">
            Logg ut
          </Button>
        </Group>
      </Group>
    </AppShell.Header>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppShell header={{ height: 56 }}>
        <Nav />
        <AppShell.Main>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route
              path="/"
              element={
                <Protected>
                  <TripsPage />
                </Protected>
              }
            />
            <Route
              path="/customers"
              element={
                <Protected>
                  <CustomersList />
                </Protected>
              }
            />
            <Route
              path="/locations"
              element={
                <Protected>
                  <LocationList />
                </Protected>
              }
            />
            <Route
              path="/drivers"
              element={
                <Protected>
                  <DriverList />
                </Protected>
              }
            />
            <Route
              path="/drivers/:id"
              element={
                <Protected>
                  <DriverShow />
                </Protected>
              }
            />

            <Route
              path="/customers/:id"
              element={
                <Protected>
                  <CustomerShow />
                </Protected>
              }
            />
            <Route
              path="/flights"
              element={
                <Protected>
                  <FlightSearch />
                </Protected>
              }
            />
            <Route
              path="/flights/eta"
              element={
                <Protected>
                  <FlightETA />
                </Protected>
              }
            />

            <Route
              path="/display"
              element={
                <Protected>
                  <DisplayBoard />
                </Protected>
              }
            />
          </Routes>
        </AppShell.Main>
      </AppShell>
    </AuthProvider>
  );
}
