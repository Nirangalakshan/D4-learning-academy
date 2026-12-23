import { NextResponse } from "next/server";
import {
  ownerGet,
  ownerPost,
  ownerPatch,
  ownerError,
} from "@/lib/owner-server";
import { privateHeaders } from "@/lib/portal-server";
type Context = { params: Promise<{ path: string[] }> };
export async function GET(req: Request, context: Context) {
  try {
    return NextResponse.json(await ownerGet(req, (await context.params).path), {
      headers: privateHeaders,
    });
  } catch (error) {
    return ownerError(error);
  }
}
export async function POST(req: Request, context: Context) {
  try {
    return NextResponse.json(
      await ownerPost(req, (await context.params).path),
      { headers: privateHeaders },
    );
  } catch (error) {
    return ownerError(error);
  }
}
export async function PATCH(req: Request, context: Context) {
  try {
    return NextResponse.json(
      await ownerPatch(req, (await context.params).path),
      { headers: privateHeaders },
    );
  } catch (error) {
    return ownerError(error);
  }
}
