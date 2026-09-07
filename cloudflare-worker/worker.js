const TMDB_IMAGE_BASE = "https://image.tmdb.org";
const TMDB_API_BASE = "https://api.themoviedb.org";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // GET /
    if (request.method === "GET" && url.pathname === "/") {
      return Response.json({
        name: "TMDB Proxy API",
        status: "running",
      });
    }

    // GET /image/{full_path}
    if (request.method === "GET" && url.pathname.startsWith("/image/")) {
      return handleImageProxy(request, url);
    }

    // GET /info-api/{full_path}
    if (
      request.method === "GET" &&
      url.pathname.startsWith("/info-api/")
    ) {
      return handleApiProxy(request, url);
    }

    return new Response("Not Found", {
      status: 404,
    });
  },
};


async function handleImageProxy(request, url) {
  // Equivalent to:
  // https://image.tmdb.org/t/p/{full_path}

  const fullPath = url.pathname.slice("/image/".length);

  if (!fullPath) {
    return new Response("Missing image path", {
      status: 400,
    });
  }

  const upstreamUrl =
    `${TMDB_IMAGE_BASE}/t/p/${fullPath}`;

  try {
    const response = await fetch(upstreamUrl, {
      method: "GET",
      headers: {
        "User-Agent": "Mozilla/5.0",
        "Accept-Encoding": "gzip, br",
      },
    });

    if (response.status !== 200) {
      return new Response("Image fetch failed", {
        status: 502,
      });
    }

    const headers = new Headers();

    // Preserve upstream Content-Type
    headers.set(
      "Content-Type",
      response.headers.get("Content-Type") || "image/jpeg"
    );

    // 7 days fresh + 30 days stale/revalidate
    headers.set(
      "Cache-Control",
      "public, max-age=604800, stale-while-revalidate=2592000"
    );

    // Allow cross-origin requests
    headers.set(
      "Access-Control-Allow-Origin",
      "*"
    );

    return new Response(response.body, {
      status: 200,
      headers,
    });

  } catch (error) {
    console.error("TMDB image error:", error);

    return new Response("Upstream error", {
      status: 502,
    });
  }
}


async function handleApiProxy(request, url) {
  // Equivalent to:
  // https://api.themoviedb.org/{full_path}?query=params

  const fullPath = url.pathname.slice("/info-api/".length);

  if (!fullPath) {
    return new Response("Missing API path", {
      status: 400,
    });
  }

  const upstreamUrl =
    new URL(`${TMDB_API_BASE}/${fullPath}`);

  // Preserve all query parameters.
  url.searchParams.forEach((value, key) => {
    upstreamUrl.searchParams.append(key, value);
  });

  try {
    const response = await fetch(upstreamUrl.toString(), {
      method: "GET",
      headers: {
        "User-Agent": "Mozilla/5.0",
      },
    });

    if (response.status !== 200) {
      return new Response("API fetch failed", {
        status: 502,
      });
    }

    const headers = new Headers();

    // Preserve upstream Content-Type
    headers.set(
      "Content-Type",
      response.headers.get("Content-Type") || "application/json"
    );

    // Allow cross-origin requests
    headers.set(
      "Access-Control-Allow-Origin",
      "*"
    );

    // 5 minutes fresh + 15 minutes stale/revalidate
    headers.set(
      "Cache-Control",
      "public, max-age=300, stale-while-revalidate=900"
    );

    return new Response(response.body, {
      status: 200,
      headers,
    });

  } catch (error) {
    console.error("TMDB API error:", error);

    return new Response("Upstream error", {
      status: 502,
    });
  }
}
