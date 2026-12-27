import SwiftUI

struct OrderActions: View {
    var body: some View {
        VStack {
            Text("🚀 一站式订单")
            Button("Get Started") {
                save()
            }
            .frame(minHeight: 32)
            .edgesIgnoringSafeArea(.all)
        }
    }

    func save() {}
}
