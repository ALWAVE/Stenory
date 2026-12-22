import { DocumentLinks } from "./Documents";
import { Cover } from "./Cover";
import { Wordmark } from "../components/Brand";
import { useEffect, useState, useRef } from "react";
import { Eye, EyeOff, LogOut } from "lucide-react";
import { auth, ApiError, saveName, workspace } from "../services/api";

function changedAccount(meetingId?: string) {
  sessionStorage.removeItem("stonary.saveGuest");
  sessionStorage.removeItem("stonary.guest");
  sessionStorage.removeItem("stonary.guestDraft");
  sessionStorage.removeItem("draft");
  sessionStorage.removeItem("editor");
  localStorage.setItem("stenory.accountChanged", crypto.randomUUID());
  history.replaceState(null, "", meetingId ? "/meetings/" + meetingId : "/");
  location.reload();
}
export function Logout({ en }: { en: boolean }) {
  const [failed, fail] = useState(false);
  return (
    <button
      className="btn"
      onClick={async () => {
        try {
          await auth("logout");
          changedAccount();
        } catch {
          fail(true);
        }
      }}
    >
      <LogOut size={15} />
      {failed
        ? en
          ? "Retry logout"
          : "Повторить выход"
        : en
          ? "Sign out"
          : "Выйти"}
    </button>
  );
}
export function Account({
  en,
  enter,
}: {
  en: boolean;
  enter: (text: string, submit: boolean) => void;
}) {
  const t = (ru: string, eng: string) => (en ? eng : ru);
  const [route, go] = useState(location.hash),
    [draft, change] = useState(() =>
      location.hash === "#register"
        ? sessionStorage.getItem("stonary.guestDraft") || ""
        : "",
    ),
    [naming, askName] = useState(false);
  useEffect(() => {
    const update = () => {
      go(location.hash);
      fail("");
      show(false);
    };
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  const guestId = sessionStorage.getItem("stonary.saveGuest") || undefined;
  const transferred = useRef<string | undefined>(undefined);
  const register = route === "#register";
  async function finish() {
    if (draft.trim()) {
      const data = await workspace();
      sessionStorage.setItem(data.session + ".draft", draft);
    }
    changedAccount(transferred.current);
  }
  const [visible, show] = useState(false),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);

  if (naming)
    return (
      <div className="accountScreen welcomeScreen">
        <div className="accountStack">
          <Wordmark />
          <h1>{t("Как вас называть?", "What should we call you?")}</h1>
          <p>
            {t(
              "Так мы будем обращаться к вам в Stonary.",
              "This is how we’ll greet you in Stonary.",
            )}
          </p>
          <form
            className="accountForm"
            onSubmit={async (e) => {
              e.preventDefault();
              if (busy) return;
              const name = String(
                new FormData(e.currentTarget).get("name") || "",
              ).trim();
              wait(true);
              try {
                await saveName(name);
                await finish();
              } catch {
                fail(
                  t(
                    "Укажите имя до 48 символов и повторите попытку.",
                    "Enter a name up to 48 characters and try again.",
                  ),
                );
                wait(false);
              }
            }}
          >
            <label>
              {t("Ваше имя", "Your name")}
              <input
                name="name"
                autoComplete="given-name"
                autoFocus
                maxLength={48}
                required
                placeholder={t("Например, Артём", "e.g. Alex")}
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <button className="primary" disabled={busy}>
              {t("Продолжить", "Continue")}
            </button>
          </form>
        </div>
      </div>
    );
  if (!register && route !== "#login")
    return (
      <Cover
        demo={(submit) => enter(draft, submit)}
        en={en}
        draft={draft}
        change={change}
      />
    );
  return (
    <div className="accountScreen welcomeScreen">
      <div className="accountStack">
        <a href="#" aria-label={t("На главную", "Home")}>
          <Wordmark />
        </a>
        <h1>
          {register
            ? t("Создайте аккаунт", "Create your account")
            : t("С возвращением", "Welcome back")}
        </h1>
        <p>
          {register && guestId
            ? t(
                "Сохраним ваши встречи и задачи. Все 5 единиц Free останутся доступны.",
                "Your meetings and tasks will be saved. All 5 Free credits stay available.",
              )
            : register
              ? t(
                  "Пять единиц анализа каждый месяц бесплатно.",
                  "Five free analysis credits every month.",
                )
              : t(
                  "Войдите, чтобы продолжить работу со встречами.",
                  "Sign in to return to your meetings.",
                )}
        </p>
        <form
          className="accountForm"
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            const data = new FormData(e.currentTarget);
            fail("");
            wait(true);
            try {
              const result = await auth<{ meetingId?: string } | undefined>(
                register ? "register" : "login",
                {
                  guestMeetingId: register ? guestId : undefined,
                  email: data.get("email"),
                  password: data.get("password"),
                },
              );
              if (register) {
                transferred.current = result?.meetingId;
                askName(true);
                wait(false);
              } else await finish();
            } catch (e) {
              const code: string = e instanceof ApiError ? e.code : "";
              if (code === "guestExpired")
                sessionStorage.removeItem("stonary.saveGuest");
              fail(
                code === "guestBusy"
                  ? t(
                      "Дождитесь завершения демо и повторите регистрацию.",
                      "Wait for the demo to finish and try again.",
                    )
                  : code === "guestExpired"
                    ? t(
                        "Срок демо истёк. Обновите страницу для регистрации без переноса.",
                        "Demo expired. Reload to register without importing.",
                      )
                    : code === "loginFailed"
                      ? t(
                          "Неверная почта или пароль.",
                          "Incorrect email or password.",
                        )
                      : code === "accountInput"
                        ? t(
                            "Проверьте адрес почты и длину пароля.",
                            "Check your email and password length.",
                          )
                        : code === "registrationFailed"
                          ? t(
                              "Не удалось создать аккаунт. Попробуйте войти.",
                              "Cannot register. Try signing in.",
                            )
                          : code === "providerLimit"
                            ? t(
                                "Слишком много попыток. Подождите минуту.",
                                "Too many attempts. Wait a minute.",
                              )
                            : t(
                                "Не удалось связаться с сервером.",
                                "Cannot reach the server.",
                              ),
              );
              wait(false);
            }
          }}
        >
          <label>
            {t("Электронная почта", "Email")}
            <input
              type="email"
              name="email"
              autoComplete="username"
              required
              maxLength={254}
              placeholder="name@example.com"
            />
          </label>
          <label>
            {t("Пароль", "Password")}
            <span className="passwordField">
              <input
                key={String(register)}
                type={visible ? "text" : "password"}
                name="password"
                autoComplete={register ? "new-password" : "current-password"}
                required
                minLength={12}
                maxLength={128}
                placeholder={t("От 12 символов", "At least 12 characters")}
              />
              <button
                type="button"
                aria-label={
                  visible
                    ? t("Скрыть пароль", "Hide password")
                    : t("Показать пароль", "Show password")
                }
                onClick={() => show(!visible)}
              >
                {visible ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </span>
          </label>

          {error && <p role="alert">{error}</p>}
          <button type="submit" className="primary" disabled={busy}>
            {busy
              ? "…"
              : register
                ? t("Зарегистрироваться", "Create account")
                : t("Войти", "Sign in")}
          </button>
          <p className="switchLogin">
            {register
              ? t("Уже есть аккаунт?", "Already registered?")
              : t("Впервые здесь?", "New here?")}{" "}
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                location.hash = register ? "login" : "register";
                fail("");
                show(false);
              }}
            >
              {register ? t("Войти", "Sign in") : t("Регистрация", "Register")}
            </button>
          </p>
        </form>
        <DocumentLinks en={en} />
      </div>
    </div>
  );
}
