"""
Script para autenticar o WhatsApp Web.
Rode este script UMA VEZ localmente para escanear o QR code.
Após autenticar, a sessão fica salva em ./chrome-data.
"""

import os
import time
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.chrome.service import Service
from webdriver_manager.chrome import ChromeDriverManager

# Usa caminho absoluto para evitar erro de permissão no Windows
chrome_data_path = os.path.join(os.getcwd(), "chrome-data")
os.makedirs(chrome_data_path, exist_ok=True)

print(f"Diretório de dados: {chrome_data_path}")

options = Options()
options.add_argument(f"--user-data-dir={chrome_data_path}")
options.add_argument("--no-sandbox")
options.add_argument("--disable-dev-shm-usage")

service = Service(ChromeDriverManager().install())
driver = webdriver.Chrome(service=service, options=options)
driver.get("https://web.whatsapp.com")

print("\n=== ESCANEIE O QR CODE NO NAVEGADOR ===")
print("Abra o WhatsApp no celular > Dispositivos conectados > Conectar dispositivo")
print("Aguardando 60 segundos para você escanear...\n")

time.sleep(60)

driver.quit()
print("Sessão salva com sucesso!")
print("Agora pode subir o container Docker.")
