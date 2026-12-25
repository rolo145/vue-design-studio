import { componentApi } from "../../utils/componentApi";

// The props, events and slots a component declares, read from its file.
export default defineEventHandler(async (event) => {
  const name = getRouterParam(event, "name") ?? "";
  if (!/^[A-Z][\w]*$/.test(name)) {
    throw createError({ statusCode: 400, statusMessage: "Invalid component name." });
  }
  const api = await componentApi(process.cwd(), name);
  if (!api) {
    throw createError({ statusCode: 404, statusMessage: "No such component." });
  }
  return api;
});
