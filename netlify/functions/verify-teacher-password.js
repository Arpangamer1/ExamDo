export const handler = async (event, context) => {
  // Only allow POST requests
  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Method Not Allowed" }),
    };
  }

  try {
    const { password } = JSON.parse(event.body);
    const expectedPassword = process.env.TEACHER_PASSWORD;

    // Log lengths to Netlify function logs for debugging mismatch issues without exposing raw passwords
    console.log(`[AUTH] Verification attempt: received length = ${password?.length || 0}, expected length = ${expectedPassword?.length || 0}`);

    if (!expectedPassword) {
      return {
        statusCode: 500,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: "Server Configuration Error: Teacher password not set on host." }),
      };
    }

    if (password === expectedPassword) {
      return {
        statusCode: 200,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ success: true }),
      };
    } else {
      return {
        statusCode: 401,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ success: false, error: "Incorrect password" }),
      };
    }
  } catch (error) {
    return {
      statusCode: 400,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Invalid JSON body" }),
    };
  }
};
