# Axon no balão flutuante

O balão da versão em produção preserva os recursos anteriores. A nova área acompanha o paciente em foco no Passômetro e tem análise local, PubMed e um campo próprio para perguntas. A resposta ampliada usa a função de IA do Supabase já utilizada nesta edição do AXON.

## PubMed e perguntas de estudo

No painel flutuante, **Buscar no PubMed** mostra título, autoria, revista, data, PMID e link. O assunto sugerido usa termos médicos fixos, sem colocar texto do prontuário na consulta. A pesquisa pode ser editada com termos bibliográficos. A consulta usa NCBI E-utilities e, se necessário, o índice MED do Europe PMC; sem retorno, o painel informa que não conseguiu pesquisar. A variável de servidor `NCBI_API_KEY` é opcional.

Perguntas digitadas continuam recebendo primeiro a resposta local. Para uma resposta livre, **Resposta ampliada com IA (caso fictício)** mostra exatamente a pergunta, o tema e os sinais que serão enviados, e exige confirmação por pergunta. Usa o provedor já configurado no AXON; sem credencial válida não há resposta generativa. Não envie informações reais. Os artigos são referências para leitura e não representam validação de uma conduta.

## FASTHUG MAIDENS

O botão no quadro flutuante abre os 14 itens do mnemônico original para UTI adulta, com achados documentados, lacunas e ações a conferir. Cada item de revisão mostra suas referências. Os resultados são locais; não gravam nem executam condutas e não atribuem conformidade apenas por encontrar menção no prontuário. É possível filtrar só prioridades e itens a conferir.
