# Daath no AXON

Abra **Ferramentas → Daath · Treinamento** com uma conta AXON. O modo guiado não exige conta OpenAI. A tela usa apenas cenários fictícios do catálogo. Não há campo livre, anexos, acesso ao passômetro, persistência de conversa ou integração com a memória do dot do ChatGPT.

## Piloto opcional com a API OpenAI

Configure no servidor, inicialmente só no ambiente de prévia:

- `DAATH_OPENAI_API_KEY`: chave de um projeto de API OpenAI dedicado. Não use prefixo `VITE_` nem coloque a chave no GitHub.
- `DAATH_PILOT_USER_IDS`: IDs de usuários AXON autorizados para o piloto, separados por vírgula. Deixe vazio para desativar o envio à API.
- `DAATH_OPENAI_MODEL`: opcional; o padrão é `gpt-5.4-mini`.

A função exige o login AXON pelo middleware Supabase existente. Apenas os dois identificadores do catálogo entram na função e apenas os textos de simulação são enviados à API. O token de login e o ID do usuário não são enviados à OpenAI. A chamada usa `store: false`. Isso não significa ausência de todos os registros operacionais do provedor. Para contas sem acesso ao piloto, sem chave ou se a chamada falhar, aparece um exemplo local, identificado como **Exemplo guiado**.

Antes de ampliar o piloto, configure alertas de gasto no projeto de API e aplique limites de requisições no ambiente publicado.
