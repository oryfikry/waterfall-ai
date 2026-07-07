import { Elysia } from "elysia";
import { AppError } from "../lib/errors";

export interface ErrorResponse {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export function formatError(error: AppError): ErrorResponse {
  return {
    error: {
      code: error.code,
      message: error.message,
      details: error.details,
    },
  };
}

export const errorHandler = new Elysia({ name: "error-handler" }).onError(
  ({ code, error, set }) => {
    if (error instanceof AppError) {
      set.status = error.statusCode;
      return formatError(error);
    }

    // Elysia validation errors
    if (code === "VALIDATION") {
      set.status = 422;
      return {
        error: {
          code: "VALIDATION_ERROR",
          message: error.message,
          details: "all" in error ? error.all : undefined,
        },
      };
    }

    // Not found
    if (code === "NOT_FOUND") {
      set.status = 404;
      return {
        error: {
          code: "NOT_FOUND",
          message: "Route not found",
        },
      };
    }

    // Unknown errors
    console.error("Unhandled error:", error);
    set.status = 500;
    return {
      error: {
        code: "INTERNAL_ERROR",
        message: "Internal server error",
      },
    };
  },
);
