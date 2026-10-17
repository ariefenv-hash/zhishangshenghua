import { redirect } from "next/navigation";

export default function Home() {
  // 游戏本体为纯原生多文件网页, 位于 public/game/, 根路由直接跳转
  redirect("/game/index.html");
}
