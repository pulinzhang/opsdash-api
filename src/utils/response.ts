import { Response } from 'express';

export interface PaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  message?: string;
  data?: T;
  pagination?: PaginationInfo;
  error?: unknown;
}

/**
 * 成功响应
 */
export const successResponse = <T>(
  res: Response,
  data?: T,
  message?: string,
  statusCode: number = 200
): Response => {
  const response: ApiResponse<T> = {
    success: true,
  };

  if (message) {
    response.message = message;
  }

  if (data !== undefined) {
    response.data = data;
  }

  return res.status(statusCode).json(response);
};

/**
 * 分页响应
 */
export const paginatedResponse = <T>(
  res: Response,
  data: T[],
  pagination: PaginationInfo,
  message?: string
): Response => {
  const response: ApiResponse<T[]> = {
    success: true,
    data,
    pagination,
  };

  if (message) {
    response.message = message;
  }

  return res.status(200).json(response);
};

/**
 * 错误响应
 */
export const errorResponse = (
  res: Response,
  message: string,
  statusCode: number = 400,
  error?: unknown
): Response => {
  const response: ApiResponse = {
    success: false,
    message,
  };

  if (error) {
    response.error = error;
  }

  return res.status(statusCode).json(response);
};

/**
 * 未找到响应
 */
export const notFoundResponse = (
  res: Response,
  message: string = 'Resource not found'
): Response => {
  return errorResponse(res, message, 404);
};

/**
 * 服务器错误响应
 */
export const serverErrorResponse = (
  res: Response,
  message: string = 'Internal Server Error',
  error?: string
): Response => {
  return errorResponse(res, message, 500, error);
};
