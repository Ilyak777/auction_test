import { useEffect } from 'react';
import { retrieveRawInitData } from '@tma.js/sdk-react';
import './styles.css';

const tiles = [
  {
    title: 'API готовится',
    copy: 'Бэкенд на NestJS слушает порт 3000 и отдаёт приветственный GET /.'
  },
  {
    title: 'UI заглушка',
    copy: 'Здесь пока просто декорации на React, позже заменим на полноценные экраны.'
  },
  {
    title: 'Монорепа',
    copy: 'Вся сборка лежит в npm workspaces: apps/backend и apps/frontend.'
  }
];

export default function App() {
  useEffect(() => {
    try {
      // 1️⃣ Пытаемся получить raw initData через tma.js
      const initDataRaw = retrieveRawInitData();

      if (!initDataRaw) {
        return;
      }

const body = new URLSearchParams();
body.append('initData', initDataRaw);

fetch('https://6366854496a5.ngrok-free.app/auth/telegram', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/x-www-form-urlencoded',
  },
  body: body.toString(),
})



    } catch (err) {
      console.log('Telegram SDK error: ' + String(err));
    }
  }, []);

  return (
    <div className="page">
      <div className="shell">
        <div className="eyebrow">React placeholder</div>
        <h1>Аукцион в разработке</h1>
        <p className="lead">
          Быстрая заглушка для фронтенда. Можно запускать, щёлкать и проверять
          что сборка живёт. Когда появится дизайн/логика, сюда заедут настоящие
          компоненты.
        </p>

        <div className="tiles">
          {tiles.map(({ title, copy }) => (
            <div className="tile" key={title}>
              <h3 className="tile-title">{title}</h3>
              <p className="tile-copy">{copy}</p>
            </div>
          ))}
        </div>

        <div className="cta-row">
          <a
            className="btn"
            href="https://circles-hydraulic-cigarette-salvador.trycloudflare.com"
            target="_blank"
            rel="noreferrer"
          >
            Открыть привет от бэка
          </a>
          <span className="hint">
            Запусти `npm run dev:backend` и `npm run dev:frontend` из корня, чтобы увидеть всё вместе.
          </span>
        </div>
      </div>
    </div>
  );
}
