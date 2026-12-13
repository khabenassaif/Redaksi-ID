FROM node:24-alpine
WORKDIR /srv/redaksi
COPY --chown=node:node server.mjs gateway.mjs setup.mjs access.mjs provider.mjs middleware.mjs engine.mjs ./
USER node
ENV RID_HOME=/var/lib/redaksi
EXPOSE 8443
CMD ["node", "server.mjs", "--https"]
