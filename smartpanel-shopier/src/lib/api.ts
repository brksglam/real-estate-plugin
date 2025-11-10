import { NextResponse } from "next/server";

type ResponseStatus = "success" | "error";

interface ApiResponse<T> {
  status: ResponseStatus;
  message?: string;
  data?: T;
}

export function success<T>(data: T, init?: ResponseInit) {
  const body: ApiResponse<T> = { status: "success", data };
  return NextResponse.json(body, { status: 200, ...init });
}

export function created<T>(data: T, init?: ResponseInit) {
  const body: ApiResponse<T> = { status: "success", data };
  return NextResponse.json(body, { status: 201, ...init });
}

export function error(message = "İşlem gerçekleştirilemedi.", status = 400) {
  const body: ApiResponse<null> = { status: "error", message };
  return NextResponse.json(body, { status });
}

