import React, { useContext } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { AuthContext, AuthProvider } from "../../context/Auth/AuthContext";
import api from "../../services/api";

jest.mock("../../services/api", () => ({
  __esModule: true,
  default: {
    post: jest.fn(),
    defaults: { headers: {} },
    interceptors: {
      request: { use: jest.fn() },
      response: { use: jest.fn() },
    },
  },
}));

jest.mock("../../services/socket", () => ({
  socketConnection: () => ({ on: jest.fn(), off: jest.fn() }),
}));

jest.mock("../../errors/toastError", () => jest.fn());

const loginResponse = {
  token: "test-access-token",
  user: {
    id: 1,
    email: "admin@admin.com",
    companyId: 1,
    profileImage: null,
    company: {
      id: 1,
      dueDate: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      companieSettings: [{ sendSignMessage: "enabled" }],
    },
  },
};

const LoginFlowProbe = () => {
  const { handleLogin, isAuth, user } = useContext(AuthContext);
  const location = useLocation();

  return (
    <>
      <div data-testid="authenticated">{String(isAuth)}</div>
      <div data-testid="user-id">{user.id || ""}</div>
      <div data-testid="location">{location.pathname}</div>
      <button onClick={() => handleLogin({ email: "admin@admin.com", password: "test" })}>
        Sign in
      </button>
    </>
  );
};

describe("login response processing", () => {
  beforeEach(() => {
    localStorage.clear();
    api.post.mockReset();
    api.post.mockResolvedValue({ data: loginResponse });
  });

  it("stores the token, authenticates the user, and redirects to tickets", async () => {
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <AuthProvider>
          <LoginFlowProbe />
        </AuthProvider>
      </MemoryRouter>
    );

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
      await Promise.resolve();
    });

    expect(screen.getByTestId("authenticated").textContent).toBe("true");
    expect(screen.getByTestId("user-id").textContent).toBe("1");
    expect(screen.getByTestId("location").textContent).toBe("/tickets");
    expect(JSON.parse(localStorage.getItem("token"))).toBe("test-access-token");
    expect(api.defaults.headers.Authorization).toBe("Bearer test-access-token");
  });

  it("authenticates when optional company settings are absent", async () => {
    api.post.mockResolvedValue({
      data: {
        ...loginResponse,
        user: {
          ...loginResponse.user,
          company: { id: 1 },
        },
      },
    });

    render(
      <MemoryRouter initialEntries={["/login"]}>
        <AuthProvider>
          <LoginFlowProbe />
        </AuthProvider>
      </MemoryRouter>
    );

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
      await Promise.resolve();
    });

    expect(screen.getByTestId("authenticated").textContent).toBe("true");
    expect(screen.getByTestId("location").textContent).toBe("/tickets");
    expect(JSON.parse(localStorage.getItem("token"))).toBe("test-access-token");
  });
});
