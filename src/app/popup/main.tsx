import { render } from "preact";
import { App } from "./App";
import "./globals.css";

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Missing #root element in popup.html");
}

render(<App />, rootElement);
