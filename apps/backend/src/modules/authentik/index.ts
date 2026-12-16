import { ModuleProvider, Modules } from "@medusajs/framework/utils"
import AuthentikAuthProvider from "./service"

export default ModuleProvider(Modules.AUTH, {
  services: [AuthentikAuthProvider],
})
