# Avisos por e-mail

O site avisa por e-mail:

- o profissional, quando chega um pedido para ele (aberto ou convite direto);
- o cliente, quando chega uma proposta;
- o profissional, quando a proposta dele é aceita.

Os avisos ficam numa fila no banco (`notifications`). A cada minuto o Supabase
envia os pendentes pela Brevo (plano grátis: 300 e-mails por dia). Enquanto a
chave não estiver configurada, nada é enviado e os avisos ficam esperando.

## Como ligar (uma vez só)

1. Crie uma conta grátis em brevo.com.
2. Em **Senders, domains & dedicated IPs > Senders**, adicione o e-mail que vai
   aparecer como remetente e confirme pelo link que chega nele.
3. Em **SMTP & API > API keys**, crie uma chave.
4. No Supabase, abra **SQL Editor** e rode (trocando os valores):

```sql
select vault.create_secret('CHAVE_DA_BREVO', 'brevo_api_key');
select vault.create_secret('seu-email@exemplo.com', 'email_from');
select vault.create_secret('https://obra-ja-blue.vercel.app', 'site_url');
```

A chave fica guardada só no Supabase. Ela não vai para o site, para a Vercel
nem para o GitHub.

## Conferir

```sql
select kind, created_at, sent_at, attempts, last_error
from public.notifications where channel = 'email'
order by created_at desc limit 20;
```

`sent_at` preenchido e `last_error` vazio quer dizer que a Brevo aceitou o
e-mail. Cada aviso é tentado no máximo 3 vezes.

## Trocar de provedor

Só a função `public.send_email_http` conhece a Brevo. Para trocar (por exemplo
pela Resend quando houver domínio próprio), basta mudar essa função.
