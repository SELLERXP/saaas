import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:url_launcher/url_launcher.dart';

const endpoint = String.fromEnvironment('API_URL');
const green = Color(0xff047e5d);
const navy = Color(0xff0b1220);
void main() => runApp(
  MaterialApp(
    theme: ThemeData(
      useMaterial3: true,
      colorSchemeSeed: green,
      scaffoldBackgroundColor: const Color(0xfff5f9f8),
      inputDecorationTheme: const InputDecorationTheme(
        border: OutlineInputBorder(),
      ),
    ),
    home: const Driver(),
    debugShowCheckedModeBanner: false,
  ),
);

class Driver extends StatefulWidget {
  const Driver({super.key});
  @override
  State<Driver> createState() => _Driver();
}

class _Driver extends State<Driver> {
  final vault = const FlutterSecureStorage();
  final email = TextEditingController(), password = TextEditingController();
  final client = HttpClient()..connectionTimeout = const Duration(seconds: 10);
  Map? data;
  bool busy = false;
  int tab = 0;
  String? error;
  @override
  void initState() {
    super.initState();
    sync();
  }

  @override
  void dispose() {
    email.dispose();
    password.dispose();
    client.close(force: true);
    super.dispose();
  }

  Future<Map> request(String path, [Map? body]) async {
    final uri = Uri.parse('$endpoint/api/v1/$path');
    if (uri.scheme != 'https') throw Exception('HTTPS requis');
    final req = await client.openUrl(body == null ? 'GET' : 'POST', uri);
    req.followRedirects = false;
    final session = await vault.read(key: 'session');
    if (session != null) req.cookies.add(Cookie('wdz', session));
    if (body != null) {
      req.headers.contentType = ContentType.json;
      req.add(utf8.encode(jsonEncode(body)));
    }
    final response = await req.close().timeout(const Duration(seconds: 20));
    final result = await utf8.decoder.bind(response).join();
    if (response.statusCode == 401) {
      await vault.delete(key: 'session');
      data = null;
    }
    if (response.statusCode != 200) throw Exception();
    final parsed = jsonDecode(result) as Map;
    if (path == 'login') {
      if (parsed['role'] != 'driver') throw Exception();
      final cookie = response.cookies.firstWhere((c) => c.name == 'wdz');
      await vault.write(key: 'session', value: cookie.value);
      password.clear();
    }
    return parsed;
  }

  Future<void> sync([String? action, Map? body]) async {
    if (busy) return;
    setState(() {
      busy = true;
      error = null;
    });
    try {
      if (action != null) await request(action, body);
      if (await vault.containsKey(key: 'session'))
        data = await request('dashboard');
    } catch (_) {
      error = 'Vérifiez votre accès et la connexion, puis actualisez.';
    } finally {
      if (action == 'logout') {
        data = null;
        await vault.delete(key: 'session');
      }
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> update(Map p, String status) async {
    final paid = status == 'delivered';
    if (paid &&
        await showDialog<bool>(
              context: context,
              builder: (ctx) => AlertDialog(
                title: Text('Encaissement de ${p["amount"]} DZD reçu ?'),
                actions: [
                  TextButton(
                    onPressed: () => Navigator.pop(ctx, false),
                    child: const Text('Annuler'),
                  ),
                  FilledButton(
                    onPressed: () => Navigator.pop(ctx, true),
                    child: const Text('Confirmer'),
                  ),
                ],
              ),
            ) !=
            true)
      return;
    await sync('parcels/${p["id"]}/status', {
      'status': status,
      'paid': paid,
      'reason': 'Destinataire absent',
    });
  }

  Widget card(Map p) => Card(
    color: Colors.white,
    elevation: 0,
    margin: const EdgeInsets.only(bottom: 14),
    child: Padding(
      padding: const EdgeInsets.all(18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            '${p["ref"]}   ·   ${p["city"]}',
            style: const TextStyle(color: green, fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 8),
          Text(p['customer'], style: Theme.of(context).textTheme.titleLarge),
          Text('${p["amount"]} DZD   ·   ${p["note"] ?? ""}'),
          if (p['status'] == 'failed') Text(p['reason']),
          if (!['delivered', 'failed'].contains(p['status'])) ...[
            Row(
              children: [
                TextButton.icon(
                  onPressed: () =>
                      launchUrl(Uri(scheme: 'tel', path: p['phone'])),
                  icon: const Icon(Icons.phone),
                  label: const Text('Appeler'),
                ),
                TextButton.icon(
                  onPressed: () => launchUrl(
                    Uri.https('www.google.com', '/maps/dir/', {
                      'api': '1',
                      'destination': '${p["lat"]},${p["lng"]}',
                    }),
                    mode: LaunchMode.externalApplication,
                  ),
                  icon: const Icon(Icons.navigation),
                  label: const Text('Itinéraire'),
                ),
              ],
            ),
            FilledButton(
              onPressed: busy
                  ? null
                  : () => update(
                      p,
                      p['status'] == 'assigned' ? 'transit' : 'delivered',
                    ),
              child: Text(
                p['status'] == 'assigned'
                    ? 'Démarrer'
                    : 'Confirmer la livraison',
              ),
            ),
            if (p['status'] == 'transit')
              TextButton(
                onPressed: busy ? null : () => update(p, 'failed'),
                child: const Text('Signaler une absence'),
              ),
          ],
        ],
      ),
    ),
  );
  @override
  Widget build(BuildContext context) {
    final parcels = (data?['parcels'] as List? ?? []).cast<Map>();
    final visible = parcels.where(
      (p) => [
        ['assigned', 'transit'],
        ['delivered'],
        ['failed'],
      ][tab].contains(p['status']),
    );
    final cash = parcels
        .where((p) => p['paid'] == true)
        .fold<int>(0, (a, p) => a + (p['amount'] as int));
    return Scaffold(
      appBar: AppBar(
        backgroundColor: navy,
        foregroundColor: Colors.white,
        title: const Text(
          'WASSAL DZ',
          style: TextStyle(fontWeight: FontWeight.w900),
        ),
        actions: [
          if (data != null)
            IconButton(
              onPressed: busy ? null : () => sync('logout', {}),
              icon: const Icon(Icons.logout),
            ),
        ],
      ),
      bottomNavigationBar: data == null
          ? null
          : NavigationBar(
              selectedIndex: tab,
              onDestinationSelected: (i) => setState(() => tab = i),
              destinations: const [
                NavigationDestination(
                  icon: Icon(Icons.route),
                  label: 'Tournée',
                ),
                NavigationDestination(
                  icon: Icon(Icons.task_alt),
                  label: 'Livrés',
                ),
                NavigationDestination(
                  icon: Icon(Icons.report_outlined),
                  label: 'Échecs',
                ),
              ],
            ),
      body: SafeArea(
        child: RefreshIndicator(
          onRefresh: () => sync(),
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.all(20),
            children: [
              if (busy) const LinearProgressIndicator(),
              if (error != null)
                Text(error!, style: const TextStyle(color: Colors.red)),
              const SizedBox(height: 24),
              if (data == null) ...[
                Text(
                  'Espace livreur',
                  style: Theme.of(context).textTheme.headlineMedium,
                ),
                const SizedBox(height: 28),
                TextField(
                  controller: email,
                  keyboardType: TextInputType.emailAddress,
                  decoration: const InputDecoration(labelText: 'Email'),
                ),
                const SizedBox(height: 16),
                TextField(
                  controller: password,
                  obscureText: true,
                  decoration: const InputDecoration(labelText: 'Mot de passe'),
                ),
                const SizedBox(height: 16),
                FilledButton(
                  onPressed: busy
                      ? null
                      : () => sync('login', {
                          'email': email.text,
                          'password': password.text,
                        }),
                  child: const Text('Connexion'),
                ),
              ] else ...[
                Text(
                  data!['u']['name'],
                  style: Theme.of(context).textTheme.headlineMedium,
                ),
                Text(
                  'Total encaissé · $cash DZD',
                  style: const TextStyle(color: green),
                ),
                const SizedBox(height: 22),
                if (visible.isEmpty) const Text('Aucun colis'),
                ...visible.map(card),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
