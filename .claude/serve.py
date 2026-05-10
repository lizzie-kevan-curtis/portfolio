import os, http.server, socketserver
os.chdir('/Users/danielcurtis/Documents/Claude/Projects/Lizzie Kevan Curtis Website')
socketserver.TCPServer.allow_reuse_address = True
with socketserver.TCPServer(('', 8766), http.server.SimpleHTTPRequestHandler) as httpd:
    httpd.serve_forever()
