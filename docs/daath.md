# Daath no AXON

O botão flutuante **Daath** substitui o assistente flutuante anterior no Passômetro. O painel consulta apenas o paciente já em foco na sessão AXON. Exibe história clínica e diagnósticos, medicações e alergias, exames e condutas/metas. É uma projeção local dos dados já carregados, sem nova busca, persistência, edição ou chamada de inteligência artificial. Não há compartilhamento externo de prontuário, cópia automática ou upload.

Em **Discussão de caso → Analisar este caso fictício**, a Daath interpreta perguntas por tema no navegador com o Motor Clínico do AXON, sinaliza achados e lacunas, consulta a biblioteca local de diretrizes e monta um rascunho de monitorização e reavaliação para as próximas 12 horas. Links das referências são abertos separadamente; a busca local não envia perguntas nem contexto do caso. A conversa temporária é descartada ao fechar ou trocar de paciente. Não é um chat de IA generativa, não grava no prontuário e não executa condutas.

Abra **Treinamento com casos fictícios** no painel flutuante ou **Ferramentas → Daath · Treinamento** para acessar a página de treinamento. O modo guiado não exige conta OpenAI. A página de treinamento usa apenas cenários fictícios do catálogo. Não há campo livre, anexos, persistência de conversa ou integração com a memória do dot do ChatGPT.

## Piloto opcional com a API OpenAI

Configure no servidor, inicialmente só no ambiente de prévia:

- `DAATH_OPENAI_API_KEY`: chave de um projeto de API OpenAI dedicado. Não use prefixo `VITE_` nem coloque a chave no GitHub.
- `DAATH_PILOT_USER_IDS`: IDs de usuários AXON autorizados para o piloto, separados por vírgula. Deixe vazio para desativar o envio à API.
- `DAATH_OPENAI_MODEL`: opcional; o padrão é `gpt-5.4-mini`.

A função exige o login AXON pelo middleware Supabase existente. Apenas os dois identificadores do catálogo entram na função e apenas os textos de simulação são enviados à API. O token de login e o ID do usuário não são enviados à OpenAI. A chamada usa `store: false`. Isso não significa ausência de todos os registros operacionais do provedor. Para contas sem acesso ao piloto, sem chave ou se a chamada falhar, aparece um exemplo local, identificado como **Exemplo guiado**.

Antes de ampliar o piloto, configure alertas de gasto no projeto de API e aplique limites de requisições no ambiente publicado.
