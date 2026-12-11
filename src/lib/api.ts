import { toast } from "@/components/ui/use-toast";

// Get the API base URL from environment variables
const API_BASE_URL = import.meta.env.VITE_API_URL || '';

export async function authFetch(url: string, options: RequestInit = {}) {
  const token = localStorage.getItem('auth_token');
  
  // Prepend the API base URL if the URL is not absolute
  const fullUrl = url.startsWith('http') ? url : `${API_BASE_URL}${url}`;
  
  // Set default headers
  const headers = new Headers(options.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  try {
    const response = await fetch(fullUrl, {
      ...options,
      headers,
      credentials: 'include', // Important for cookies if using httpOnly
    });

    // Handle 401 Unauthorized
    if (response.status === 401) {
      // Try to refresh the token; the API reads it from the Authorization header.
      const refreshResponse = token ? await fetch(`${API_BASE_URL}/api/auth/refresh-token`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include',
      }) : null;

      if (refreshResponse?.ok) {
        const data = await refreshResponse.json();
        if (data.token) {
          localStorage.setItem('auth_token', data.token);
          // Retry the original request with new token
          headers.set('Authorization', `Bearer ${data.token}`);
          const retryResponse = await fetch(fullUrl, {
            ...options,
            headers,
            credentials: 'include',
          });
          if (retryResponse.status !== 401) return retryResponse;
        }
      }

      // If refresh fails, redirect to login
      localStorage.removeItem('auth_token');
      window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`;
      throw new Error('Session expired. Please log in again.');
    }

    // Handle other error statuses
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      const errorMessage = errorData.message || 'An error occurred';
      
      toast({
        title: 'Error',
        description: errorMessage,
        variant: 'destructive',
      });
      
      throw new Error(errorMessage);
    }

    return response;
  } catch (error) {
    console.error('API call failed:', error);
    throw error;
  }
}
